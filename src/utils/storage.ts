import * as FileSystem from 'expo-file-system';
import { MMKV } from 'react-native-mmkv';

import type { AppSettings, FPS, Frame, Layer, Point, Project, ProjectMeta, Stroke, StrokeTool } from '../types';
import { AUTOSAVE_INTERVAL_SEC, CANVAS_MAX_SIZE, CANVAS_MIN_SIZE, ONION_NEXT_MAX, ONION_PREV_MAX } from '../types';
import { createEmptyFrame, createLayer } from './factories';

/**
 * Local persistence layer. 100% offline.
 * Layout:
 *   <documents>/projects/<id>/project.json
 *   <documents>/projects/<id>/frames/<frameId>.json
 *   <documents>/projects/<id>/rasters/
 *   <documents>/projects/<id>/exports/
 *   <documents>/projects/<id>/audio/
 * MMKV holds the small project index + settings.
 */

const mmkv = new MMKV({ id: 'toonstudio' });
const PROJECTS_KEY = 'toonstudio.projects.v1';
const SETTINGS_KEY = 'toonstudio.settings.v1';
export const PROJECTS_DIR_NAME = 'projects';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultFps: 12,
  brushSize: 6,
  onionPrev: ONION_PREV_MAX,
  onionNext: ONION_NEXT_MAX,
  autoSaveIntervalSec: AUTOSAVE_INTERVAL_SEC,
  theme: 'dark',
};

function clamp(value: number, min: number, max: number): number { return Math.min(max, Math.max(min, value)); }
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return clamp(n, min, max);
}

export function loadSettings(): AppSettings {
  try {
    const raw = mmkv.getString(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      defaultFps: parsed.defaultFps === 24 ? 24 : 12,
      brushSize: clampInt(parsed.brushSize, 1, 300, DEFAULT_SETTINGS.brushSize),
      onionPrev: clampInt(parsed.onionPrev, 0, ONION_PREV_MAX, DEFAULT_SETTINGS.onionPrev),
      onionNext: clampInt(parsed.onionNext, 0, ONION_NEXT_MAX, DEFAULT_SETTINGS.onionNext),
      autoSaveIntervalSec: clampInt(parsed.autoSaveIntervalSec, 0, 3600, DEFAULT_SETTINGS.autoSaveIntervalSec),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

export function saveSettings(settings: AppSettings): void {
  try { mmkv.set(SETTINGS_KEY, JSON.stringify(settings)); } catch (error) { console.warn('[storage] save settings failed', error); }
}

export function loadProjectIndex(): ProjectMeta[] {
  try {
    const raw = mmkv.getString(PROJECTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as ProjectMeta[];
    if (!Array.isArray(list)) return [];
    return list.filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string').sort((a, b) => b.updatedAt - a.updatedAt);
  } catch { return []; }
}

export function saveProjectIndex(list: ProjectMeta[]): void {
  try { mmkv.set(PROJECTS_KEY, JSON.stringify(list)); } catch (error) { console.warn('[storage] save index failed', error); }
}

function documentBaseUri(): string {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error('Document directory available nahi hai.');
  return base.endsWith('/') ? base : `${base}/`;
}

export function projectsRoot(): string { return `${documentBaseUri()}${PROJECTS_DIR_NAME}/`; }
export function projectDir(projectId: string): string { return `${projectsRoot()}${projectId}/`; }
export function projectFile(projectId: string, relPath: string): string { return `${projectDir(projectId)}${relPath.replace(/^\/+/, '')}`; }
export function projectFileUri(projectId: string, relPath: string): string { return projectFile(projectId, relPath); }
export function projectJsonFile(projectId: string): string { return projectFile(projectId, 'project.json'); }
export function frameJsonFile(projectId: string, frameId: string): string { return projectFile(projectId, `frames/${frameId}.json`); }
export function framesIndexFile(projectId: string): string { return projectFile(projectId, 'frames/index.json'); }

async function fileExists(uri: string): Promise<boolean> {
  try { const info = await FileSystem.getInfoAsync(uri); return info.exists; } catch { return false; }
}
async function ensureDir(uri: string): Promise<void> { await FileSystem.makeDirectoryAsync(uri, { intermediates: true }); }

export async function ensureProjectDirs(projectId: string): Promise<void> {
  await ensureDir(projectDir(projectId));
  await ensureDir(projectFile(projectId, 'frames'));
  await ensureDir(projectFile(projectId, 'rasters'));
  await ensureDir(projectFile(projectId, 'exports'));
  await ensureDir(projectFile(projectId, 'audio'));
}

export async function saveFrame(projectId: string, frame: Frame): Promise<void> {
  await ensureDir(projectFile(projectId, 'frames'));
  await FileSystem.writeAsStringAsync(frameJsonFile(projectId, frame.id), JSON.stringify(frame), { encoding: FileSystem.EncodingType.UTF8 });
}

export async function saveProject(project: Project): Promise<void> {
  await ensureProjectDirs(project.id);
  await FileSystem.writeAsStringAsync(projectJsonFile(project.id), JSON.stringify(project), { encoding: FileSystem.EncodingType.UTF8 });
  const index = project.frames.map((f) => f.id);
  await FileSystem.writeAsStringAsync(framesIndexFile(project.id), JSON.stringify(index), { encoding: FileSystem.EncodingType.UTF8 });
  for (const frame of project.frames) {
    await FileSystem.writeAsStringAsync(frameJsonFile(project.id, frame.id), JSON.stringify(frame), { encoding: FileSystem.EncodingType.UTF8 });
  }
}

const STROKE_TOOLS: StrokeTool[] = ['brush', 'eraser', 'line', 'rect', 'circle'];

function normalizeStroke(raw: unknown): Stroke | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Stroke>;
  if (typeof s.id !== 'string' || !STROKE_TOOLS.includes(s.tool as StrokeTool)) return null;
  if (!Array.isArray(s.points) || s.points.length === 0) return null;
  const points: Point[] = [];
  for (const p of s.points) {
    if (p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      points.push({ x: p.x, y: p.y, pressure: typeof (p as Point).pressure === 'number' ? (p as Point).pressure : undefined });
    }
  }
  if (points.length === 0) return null;
  return {
    id: s.id,
    tool: s.tool as StrokeTool,
    color: typeof s.color === 'string' && s.color ? s.color : '#000000',
    size: typeof s.size === 'number' && Number.isFinite(s.size) && s.size > 0 ? s.size : 6,
    opacity: typeof s.opacity === 'number' && Number.isFinite(s.opacity) ? clamp(s.opacity, 0, 1) : 1,
    points,
  };
}

function normalizeLayer(raw: unknown, index: number): Layer | null {
  if (!raw || typeof raw !== 'object') return null;
  const l = raw as Partial<Layer>;
  if (typeof l.id !== 'string') return null;
  const strokes = Array.isArray(l.strokes) ? l.strokes.map(normalizeStroke).filter((s): s is Stroke => s !== null) : [];
  return { id: l.id, name: typeof l.name === 'string' && l.name.trim() ? l.name : `Layer ${index + 1}`, visible: l.visible !== false, locked: l.locked === true, opacity: typeof l.opacity === 'number' ? clamp(l.opacity, 0, 1) : 1, strokes };
}

function normalizeFrame(raw: unknown): Frame | null {
  if (!raw || typeof raw !== 'object') return null;
  const f = raw as Partial<Frame>;
  if (typeof f.id !== 'string') return null;
  const layers = Array.isArray(f.layers) ? f.layers.map(normalizeLayer).filter((l): l is Layer => l !== null) : [];
  return { id: f.id, layers: layers.length > 0 ? layers : [createLayer('Layer 1')], holdCount: typeof f.holdCount === 'number' ? Math.max(1, Math.round(f.holdCount)) : 1 };
}

export async function loadProject(projectId: string): Promise<Project | null> {
  try {
    const uri = projectJsonFile(projectId);
    if (!(await fileExists(uri))) return null;
    const text = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
    const parsed = JSON.parse(text) as Partial<Project>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.frames)) return null;
    const now = Date.now();
    const frames = parsed.frames.map(normalizeFrame).filter((f): f is Frame => f !== null);
    const fps: FPS = parsed.fps === 24 ? 24 : 12;
    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : projectId,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'Untitled Project',
      width: clampInt(parsed.width, CANVAS_MIN_SIZE, CANVAS_MAX_SIZE, 1280),
      height: clampInt(parsed.height, CANVAS_MIN_SIZE, CANVAS_MAX_SIZE, 720),
      fps,
      presetType: (parsed.presetType as Project['presetType']) ?? 'animation',
      dpi: typeof parsed.dpi === 'number' ? parsed.dpi : undefined,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
      frames: frames.length > 0 ? frames : [createEmptyFrame()],
      audioTracks: Array.isArray(parsed.audioTracks) ? parsed.audioTracks : [],
    };
  } catch (error) { console.warn('[storage] loadProject failed', error); return null; }
}

export async function deleteProjectFiles(projectId: string): Promise<void> {
  try { await FileSystem.deleteAsync(projectDir(projectId), { idempotent: true }); } catch (error) { console.warn('[storage] deleteProjectFiles failed', error); }
}

export async function listProjectJsonFiles(projectId: string): Promise<string[]> {
  // Utility for debugging / future migration.
  const dir = projectDir(projectId);
  try { return await FileSystem.readDirectoryAsync(dir); } catch { return []; }
}
