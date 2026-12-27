import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Audio } from 'expo-av';
import type { AudioTrack, AudioTrackType, Project } from '../types';
import { uid } from './id';
import { ensureProjectDirs, projectFile } from './storage';
import { extractWaveformPeaks } from '../audio/waveform';

export function frameToMs(frame: number, fps: number): number {
  return (Math.max(0, frame) / Math.max(1, fps)) * 1000;
}
export function msToFrame(ms: number, fps: number): number {
  return Math.floor((Math.max(0, ms) / 1000) * Math.max(1, fps));
}

export function getAudioTrackDurationMs(track: AudioTrack): number {
  if (typeof track.durationMs === 'number' && track.durationMs > 0) return track.durationMs;
  // fallback estimate from frame span
  const frames = Math.max(1, (track.endFrame ?? 0) - (track.startFrame ?? 0));
  return frames * (1000 / 12);
}

export async function importAudioToProject(project: Project, type: AudioTrackType = 'bgm'): Promise<AudioTrack | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/m4a', 'audio/x-m4a'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || res.assets.length === 0) return null;
  const asset = res.assets[0];
  const srcUri = asset.uri;
  const name = asset.name || `audio_${Date.now()}`;
  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(name);
  const ext = (extMatch?.[1] || 'm4a').toLowerCase();
  const id = uid('aud');
  await ensureProjectDirs(project.id);
  const destUri = projectFile(project.id, `audio/${id}.${ext}`);
  await FileSystem.copyAsync({ from: srcUri, to: destUri });

  // duration: try to read from asset or probe by loading later; for now estimate from file size? unknown.
  // We'll set durationMs undefined and let engine/waveform handle; better: caller may update after load.
  const waveform = await extractWaveformPeaks(destUri, 200);

  let durationMs = 0;
  try {
    const { sound, status } = await Audio.Sound.createAsync({ uri: destUri }, { shouldPlay: false });
    if ((status as any).isLoaded && typeof (status as any).durationMillis === 'number') {
      durationMs = (status as any).durationMillis;
    }
    try { await sound.unloadAsync(); } catch {}
  } catch {}
  if (!durationMs) durationMs = 10000;
  const fps = project.fps || 12;
  const startFrame = 0;
  const endFrame = Math.max(startFrame + 1, Math.ceil((durationMs / 1000) * fps));

  const track: AudioTrack = {
    id,
    name,
    type,
    uri: destUri,
    startFrame,
    endFrame,
    offsetMs: 0,
    volume: 1,
    muted: false,
    solo: false,
    loop: false,
    durationMs,
    waveform,
  };
  return track;
}

export async function persistRecordedVoice(project: Project, sourceUri: string, durationMs: number, startFrame: number): Promise<AudioTrack> {
  const id = uid('aud');
  await ensureProjectDirs(project.id);
  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(sourceUri);
  const ext = (extMatch?.[1] || 'm4a').toLowerCase();
  const destUri = projectFile(project.id, `audio/${id}.${ext}`);
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  const waveform = await extractWaveformPeaks(destUri, 200);
  const fps = project.fps || 12;
  const framesLong = Math.max(1, Math.ceil((Math.max(0, durationMs) / 1000) * fps));
  return {
    id,
    name: `Voice ${new Date().toLocaleTimeString()}`,
    type: 'voice',
    uri: destUri,
    startFrame,
    endFrame: startFrame + framesLong,
    offsetMs: 0,
    volume: 1,
    muted: false,
    solo: false,
    loop: false,
    durationMs,
    waveform,
  };
}

export async function deleteAudioTrackFile(track: AudioTrack): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(track.uri);
    if (info.exists) await FileSystem.deleteAsync(track.uri, { idempotent: true });
  } catch {}
}

export function normalizeAudioTracks(project: Project): AudioTrack[] {
  const tracks = Array.isArray(project.audioTracks) ? project.audioTracks : [];
  return tracks.map((t, i) => ({
    id: t.id || uid('aud'),
    name: t.name || `Track ${i + 1}`,
    type: t.type || 'bgm',
    uri: t.uri,
    startFrame: Math.max(0, Math.round(t.startFrame || 0)),
    endFrame: Math.max(Math.max(0, Math.round(t.startFrame || 0)) + 1, Math.round(t.endFrame || 1)),
    offsetMs: Math.round(t.offsetMs || 0),
    volume: Math.max(0, Math.min(1, typeof t.volume === 'number' ? t.volume : 1)),
    muted: !!t.muted,
    solo: !!t.solo,
    loop: !!t.loop,
    durationMs: typeof t.durationMs === 'number' ? t.durationMs : undefined,
    waveform: Array.isArray(t.waveform) ? t.waveform : undefined,
  })).filter((t) => typeof t.uri === 'string' && t.uri.length > 0);
}
