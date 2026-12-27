/**
 * Phase 5 — Export utilities.
 *
 * Renders each frame to PNG via Skia offscreen surface, then:
 *  - MP4: ffmpeg-kit-react-native (concat PNG sequence -> MP4 at project.fps)
 *  - GIF: ffmpeg-kit-react-native (PNG sequence -> GIF)
 *  - PNG sequence: zipped (fflate; pure JS, no extra native dep)
 *
 * Files are written to cache during render, then saved to Downloads when
 * possible (expo-media-library / SAF) or shared via expo-sharing as fallback.
 */

import * as FileSystem from 'expo-file-system';
import { Skia, SkPath, BlendMode } from '@shopify/react-native-skia';
import { zipSync, strToU8 } from 'fflate';

import type { AudioTrack, Frame, Point, Project, StrokeTool } from '../types';
import { frameToMs } from './audio';
import { projectFile } from './storage';

export type ExportKind = 'mp4' | 'gif' | 'png-sequence';

export interface ExportProgress {
  phase: 'render' | 'encode' | 'save' | 'done';
  message: string;
  done: number;
  total: number;
  /** 0..1 */
  ratio: number;
}

export type ProgressCallback = (p: ExportProgress) => void;

export interface ExportResult {
  ok: boolean;
  uri?: string;
  filename?: string;
  error?: string;
  /** Where it was saved (downloads/share/cache) */
  destination?: 'downloads' | 'share' | 'cache';
}

function report(cb: ProgressCallback | undefined, p: ExportProgress) {
  cb?.(p);
}

function safeName(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
  return clean || 'toonstudio';
}

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function cacheBase(): string {
  const base = FileSystem.cacheDirectory;
  if (!base) throw new Error('Cache directory unavailable.');
  return base.endsWith('/') ? base : `${base}/`;
}

async function ensureDir(uri: string): Promise<void> {
  await FileSystem.makeDirectoryAsync(uri, { intermediates: true });
}

async function fileExists(uri: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}

// --------------------------- Skia rendering ---------------------------

function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.01} ${p.y + 0.01}`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    d += ` L ${p.x} ${p.y}`;
  }
  return d;
}

function shapeToSvgPath(tool: StrokeTool, points: Point[]): string {
  if (points.length < 2) return pointsToSvgPath(points);
  const a = points[0];
  const b = points[points.length - 1];
  if (tool === 'line') return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  if (tool === 'rect') {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
  }
  if (tool === 'circle') {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2;
    const ry = Math.abs(b.y - a.y) / 2;
    if (rx === 0 && ry === 0) return pointsToSvgPath([a]);
    const k = 0.5522847498;
    const ox = rx * k;
    const oy = ry * k;
    return [
      `M ${cx - rx} ${cy}`,
      `C ${cx - rx} ${cy - oy} ${cx - ox} ${cy - ry} ${cx} ${cy - ry}`,
      `C ${cx + ox} ${cy - ry} ${cx + rx} ${cy - oy} ${cx + rx} ${cy}`,
      `C ${cx + rx} ${cy + oy} ${cx + ox} ${cy + ry} ${cx} ${cy + ry}`,
      `C ${cx - ox} ${cy + ry} ${cx - rx} ${cy + oy} ${cx - rx} ${cy}`,
      'Z',
    ].join(' ');
  }
  return pointsToSvgPath(points);
}

function makeSkPath(stroke: { tool: StrokeTool; points: Point[] }): SkPath | null {
  const d =
    stroke.tool === 'brush' || stroke.tool === 'eraser'
      ? pointsToSvgPath(stroke.points)
      : shapeToSvgPath(stroke.tool, stroke.points);
  if (!d) return null;
  try {
    return Skia.Path.MakeFromSVGString(d);
  } catch {
    return null;
  }
}

function renderFrameToPngBytes(frame: Frame, width: number, height: number, background = '#FFFFFF'): Uint8Array {
  const surface = Skia.Surface.MakeOffscreen(width, height);
  if (!surface) {
    throw new Error('Offscreen surface create nahi ho paya (Skia).');
  }
  const canvas = surface.getCanvas();

  // Paper background
  const bgPaint = Skia.Paint();
  bgPaint.setColor(Skia.Color(background));
  canvas.drawRect(Skia.XYWHRect(0, 0, width, height), bgPaint);

  // Draw strokes in a layer so eraser clears strokes only (not paper).
  canvas.saveLayer(undefined);

  for (const layer of frame.layers) {
    if (!layer.visible) continue;
    for (const stroke of layer.strokes) {
      const path = makeSkPath(stroke);
      if (!path) continue;
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      paint.setStyle(1); // Stroke
      paint.setStrokeWidth(stroke.size);
      paint.setStrokeCap(1); // Round
      paint.setStrokeJoin(1); // Round
      paint.setColor(Skia.Color(stroke.color));
      paint.setAlphaf(Math.max(0, Math.min(1, stroke.opacity)));
      if (stroke.tool === 'eraser') {
        // destination-out: erase where the stroke is drawn
        paint.setBlendMode(BlendMode.DstOut);
        paint.setAlphaf(1);
        paint.setColor(Skia.Color('#000000'));
      }
      canvas.drawPath(path, paint);
    }
  }

  canvas.restore();

  const image = surface.makeImageSnapshot();
  const bytes = image.encodeToBytes(); // PNG by default
  if (!bytes) {
    throw new Error('Frame PNG encode nahi ho paya.');
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  // btoa needs binary string
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const sub = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode.apply(null, Array.from(sub) as unknown as number[]);
  }
  // global btoa is available in RN Hermes/JSC
  return btoa(binary);
}

async function renderFramesToPngFiles(
  project: Project,
  outDir: string,
  onProgress?: ProgressCallback,
): Promise<string[]> {
  await ensureDir(outDir);
  const total = project.frames.length;
  const files: string[] = [];
  for (let i = 0; i < total; i++) {
    const frame = project.frames[i];
    report(onProgress, {
      phase: 'render',
      message: `Frame ${i + 1}/${total} render ho raha hai…`,
      done: i,
      total,
      ratio: total === 0 ? 1 : i / total,
    });
    const bytes = renderFrameToPngBytes(frame, project.width, project.height, '#FFFFFF');
    const name = `frame_${String(i + 1).padStart(4, '0')}.png`;
    const uri = `${outDir}${name}`;
    await FileSystem.writeAsStringAsync(uri, bytesToBase64(bytes), {
      encoding: FileSystem.EncodingType.Base64,
    });
    files.push(uri);
  }
  report(onProgress, { phase: 'render', message: 'Frames render ho gaye.', done: total, total, ratio: 1 });
  return files;
}

// --------------------------- ffmpeg (optional native dep) ---------------------------

type FFmpegSession = {
  getReturnCode: () => Promise<{ isValueSuccess: () => boolean; getValue: () => number }>;
  getOutput: () => Promise<string>;
};

type FFmpegExecute = (command: string) => Promise<FFmpegSession>;

function getFFmpegExecute(): FFmpegExecute | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('ffmpeg-kit-react-native') as { FFmpegKit?: { execute?: FFmpegExecute } } | undefined;
    const exec = mod?.FFmpegKit?.execute;
    if (typeof exec === 'function') return exec.bind(mod!.FFmpegKit) as FFmpegExecute;
    return null;
  } catch {
    return null;
  }
}

async function runFFmpeg(command: string): Promise<{ ok: boolean; output: string }> {
  const execute = getFFmpegExecute();
  if (!execute) {
    throw new Error(
      'ffmpeg-kit-react-native installed nahi hai. MP4/GIF export ke liye is dependency ko add karke dev build rebuild karein.',
    );
  }
  const session = await execute(command);
  const rc = await session.getReturnCode();
  const output = await session.getOutput();
  const success = typeof rc.isValueSuccess === 'function' ? rc.isValueSuccess() : false;
  return { ok: success, output: output ?? '' };
}

function toFilePath(uri: string): string {
  // ffmpeg expects filesystem paths; expo file URIs start with file://
  if (uri.startsWith('file://')) return uri.replace('file://', '');
  return uri;
}

// --------------------------- Save to Downloads / share ---------------------------

async function saveToDownloads(localUri: string, filename: string, mimeType: string): Promise<ExportResult> {
  // Try expo-media-library (images/video) when available.
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const MediaLibrary = require('expo-media-library') as Partial<{
      requestPermissionsAsync: () => Promise<{ status: string; granted?: boolean }>;
      createAssetAsync: (uri: string) => Promise<{ uri: string }>;
      getAlbumAsync: (name: string) => Promise<{ id: string } | null>;
      createAlbumAsync: (name: string, asset: { uri: string }, copy: boolean) => Promise<unknown>;
      addAssetsToAlbumAsync: (assets: { uri: string }[], album: { id: string }, copy: boolean) => Promise<unknown>;
    }>;

    if (MediaLibrary && MediaLibrary.requestPermissionsAsync && MediaLibrary.createAssetAsync) {
      const perm = await MediaLibrary.requestPermissionsAsync();
      const granted = perm?.granted === true || perm?.status === 'granted';
      if (granted) {
        const asset = await MediaLibrary.createAssetAsync(localUri);
        try {
          const albumName = 'ToonStudio';
          const album = await MediaLibrary.getAlbumAsync?.(albumName);
          if (album && MediaLibrary.addAssetsToAlbumAsync) {
            await MediaLibrary.addAssetsToAlbumAsync([asset as any], album as any, false);
          } else if (MediaLibrary.createAlbumAsync) {
            await MediaLibrary.createAlbumAsync(albumName, asset as any, false);
          }
        } catch {
          // asset already saved; album placement optional
        }
        return { ok: true, uri: (asset && asset.uri) || localUri, filename, destination: 'downloads' };
      }
    }
  } catch {
    // module not installed / not available
  }

  // Fallback: expo-sharing (lets user save to Files/Downloads via system sheet)
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sharing = require('expo-sharing') as {
      isAvailableAsync: () => Promise<boolean>;
      shareAsync: (uri: string, options?: { mimeType?: string; dialogTitle?: string; UTI?: string }) => Promise<void>;
    };
    if (Sharing?.isAvailableAsync) {
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(localUri, { mimeType, dialogTitle: `Save ${filename}` });
        return { ok: true, uri: localUri, filename, destination: 'share' };
      }
    }
  } catch {
    // ignore
  }

  // Last resort: keep in cache/project exports
  return { ok: true, uri: localUri, filename, destination: 'cache' };
}

async function copyToProjectExports(projectId: string, srcUri: string, filename: string): Promise<string> {
  const dest = projectFile(projectId, `exports/${filename}`);
  try {
    if (await fileExists(dest)) {
      await FileSystem.deleteAsync(dest, { idempotent: true });
    }
  } catch {
    // ignore
  }
  await FileSystem.copyAsync({ from: srcUri, to: dest });
  return dest;
}

// --------------------------- Public API ---------------------------

function shellQuotePath(uri: string): string {
  const p = uri.replace(/^file:\/\//, '');
  return `"${p.replace(/"/g, '\\"')}"`;
}

function buildAudioMix(tracks: AudioTrack[], fps: number): { inputs: string; filter: string; hasAudio: boolean } {
  const audible = (tracks || []).filter((t) => t && t.uri && !t.muted);
  if (audible.length === 0) return { inputs: '', filter: '', hasAudio: false };
  const inputs = audible.map((t) => `-i ${shellQuotePath(t.uri)}`).join(' ');
  const filters: string[] = [];
  const labels: string[] = [];
  audible.forEach((t, i) => {
    const delayMs = Math.max(0, Math.round(frameToMs(t.startFrame || 0, fps) + (t.offsetMs || 0)));
    const vol = Math.max(0, Math.min(2, t.volume ?? 1));
    const lbl = `a${i}`;
    filters.push(`[${i + 1}:a]adelay=${delayMs}|${delayMs},volume=${vol.toFixed(3)}[${lbl}]`);
    labels.push(`[${lbl}]`);
  });
  filters.push(`${labels.join('')}amix=inputs=${labels.length}:duration=longest:dropout_transition=2[aout]`);
  return { inputs, filter: `-filter_complex "${filters.join(';')}"`, hasAudio: true };
}

export async function exportMP4(project: Project, onProgress?: ProgressCallback): Promise<ExportResult> {
  const stamp = nowStamp();
  const base = `${cacheBase()}toonstudio-export/${project.id}-${stamp}/`;
  const framesDir = `${base}frames/`;
  const outName = `${safeName(project.name)}_${stamp}.mp4`;
  const outUri = `${base}${outName}`;

  try {
    await renderFramesToPngFiles(project, framesDir, onProgress);
    report(onProgress, { phase: 'encode', message: 'MP4 encode ho raha hai (ffmpeg)…', done: 0, total: 1, ratio: 0 });
    const inputPattern = toFilePath(`${framesDir}frame_%04d.png`);
    const outPath = toFilePath(outUri);
    const fps = Math.max(1, project.fps || 12);
    const audio = buildAudioMix(project.audioTracks || [], fps);
    const vf = `scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p`;
    const cmd = audio.hasAudio
      ? `-y -framerate ${fps} -i "${inputPattern}" ${audio.inputs} ${audio.filter} -map 0:v:0 -map "[aout]" -vf "${vf}" -c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "${outPath}"`
      : `-y -framerate ${fps} -i "${inputPattern}" -vf "${vf}" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "${outPath}"`;
    const res = await runFFmpeg(cmd);
    if (!res.ok) {
      return { ok: false, error: `MP4 export fail hua.\n${res.output.slice(-800)}` };
    }
    report(onProgress, { phase: 'save', message: 'MP4 save ho raha hai…', done: 0, total: 1, ratio: 0.95 });
    const saved = await saveToDownloads(outUri, outName, 'video/mp4');
    try { await copyToProjectExports(project.id, outUri, outName); } catch { /* best effort */ }
    report(onProgress, { phase: 'done', message: 'MP4 export complete.', done: 1, total: 1, ratio: 1 });
    return { ...saved, filename: outName };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg };
  }
}

export async function exportGIF(project: Project, onProgress?: ProgressCallback): Promise<ExportResult> {
  const stamp = nowStamp();
  const base = `${cacheBase()}toonstudio-export/${project.id}-${stamp}/`;
  const framesDir = `${base}frames/`;
  const outName = `${safeName(project.name)}_${stamp}.gif`;
  const outUri = `${base}${outName}`;

  try {
    await renderFramesToPngFiles(project, framesDir, onProgress);
    report(onProgress, { phase: 'encode', message: 'GIF encode ho raha hai (ffmpeg)…', done: 0, total: 1, ratio: 0 });
    const inputPattern = toFilePath(`${framesDir}frame_%04d.png`);
    const outPath = toFilePath(outUri);
    // palettegen/paletteuse for decent quality GIF
    const cmd = `-y -framerate ${project.fps} -i "${inputPattern}" -vf "split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" -loop 0 "${outPath}"`;
    const res = await runFFmpeg(cmd);
    if (!res.ok) {
      // Fallback: simpler gif encode
      const simple = `-y -framerate ${project.fps} -i "${inputPattern}" -loop 0 "${outPath}"`;
      const res2 = await runFFmpeg(simple);
      if (!res2.ok) {
        return { ok: false, error: `GIF export fail hua.\n${res2.output.slice(-800)}` };
      }
    }
    report(onProgress, { phase: 'save', message: 'GIF save ho raha hai…', done: 0, total: 1, ratio: 0.95 });
    const saved = await saveToDownloads(outUri, outName, 'image/gif');
    try { await copyToProjectExports(project.id, outUri, outName); } catch { /* best effort */ }
    report(onProgress, { phase: 'done', message: 'GIF export complete.', done: 1, total: 1, ratio: 1 });
    return { ...saved, filename: outName };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg };
  }
}

export async function exportPNGSequence(project: Project, onProgress?: ProgressCallback): Promise<ExportResult> {
  const stamp = nowStamp();
  const base = `${cacheBase()}toonstudio-export/${project.id}-${stamp}/`;
  const outName = `${safeName(project.name)}_${stamp}_frames.zip`;
  const outUri = `${base}${outName}`;

  try {
    await ensureDir(base);
    report(onProgress, { phase: 'render', message: 'Frames render ho rahe hain…', done: 0, total: project.frames.length, ratio: 0 });

    // Render frames and zip via fflate (pure JS, no native zip dependency).
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i < project.frames.length; i++) {
      const frame = project.frames[i];
      report(onProgress, {
        phase: 'render',
        message: `Frame ${i + 1}/${project.frames.length} render ho raha hai…`,
        done: i,
        total: project.frames.length,
        ratio: project.frames.length === 0 ? 1 : (i / project.frames.length) * 0.8,
      });
      const bytes = renderFrameToPngBytes(frame, project.width, project.height, '#FFFFFF');
      const name = `frame_${String(i + 1).padStart(4, '0')}.png`;
      files[name] = bytes;
    }

    report(onProgress, { phase: 'encode', message: 'ZIP ban raha hai…', done: 0, total: 1, ratio: 0.85 });

    // Add a small manifest
    const manifest = {
      name: project.name,
      fps: project.fps,
      width: project.width,
      height: project.height,
      frameCount: project.frames.length,
      exportedAt: new Date().toISOString(),
    };
    files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

    const zipped = zipSync(files, { level: 6 });
    await FileSystem.writeAsStringAsync(outUri, bytesToBase64(zipped), {
      encoding: FileSystem.EncodingType.Base64,
    });

    report(onProgress, { phase: 'save', message: 'ZIP save ho raha hai…', done: 0, total: 1, ratio: 0.95 });
    const saved = await saveToDownloads(outUri, outName, 'application/zip');
    try { await copyToProjectExports(project.id, outUri, outName); } catch { /* best effort */ }
    report(onProgress, { phase: 'done', message: 'PNG sequence export complete.', done: 1, total: 1, ratio: 1 });
    return { ...saved, filename: outName };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg };
  }
}
