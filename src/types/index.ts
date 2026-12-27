/**
 * ToonStudio — core data model.
 * Vector-first document model (strokes editable). Offline-first.
 */

export type FPS = 12 | 24;
export type StrokeTool = 'brush' | 'eraser' | 'line' | 'rect' | 'circle';
export type ToolType =
  | 'brush'
  | 'eraser'
  | 'smudge'
  | 'blur'
  | 'bucket'
  | 'eyedropper'
  | 'lasso'
  | 'magicWand'
  | 'transform'
  | 'text'
  | 'frameDivider'
  | 'shape'
  | 'vector'
  | 'line'
  | 'rect'
  | 'circle'
  | 'fill'
  | 'hand'
  | 'select';
export type Tool = ToolType;

export interface Point { x: number; y: number; pressure?: number; }

export interface Stroke {
  id: string;
  tool: StrokeTool;
  color: string;
  size: number;
  opacity: number; // 0..1
  points: Point[];
  brushId?: string;
  stabilized?: boolean;
  createdAt?: number;
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity?: number; // 0..1 (Phase 5)
  blendMode?: string; // Phase 5
  strokes: Stroke[];
}

export interface Frame {
  id: string;
  layers: Layer[];
  holdCount?: number;
}

export type PresetCategory = 'illustration' | 'printing' | 'animation' | 'brushPattern';

export interface CanvasPreset {
  id: string;
  category: PresetCategory;
  label: string;
  width: number;
  height: number;
  dpi?: number;
  note?: string;
  isAnimation?: boolean;
  editable?: boolean;
}

export interface BrushPreset {
  id: string;
  name: string;
  category: string;
  type: 'solid' | 'soft' | 'tapered' | 'blur' | 'smudge' | 'stamp' | 'texture';
  defaultSize: number;
  defaultOpacity: number;
}

export type AudioTrackType = 'voice' | 'bgm' | 'sfx';

export interface AudioTrack {
  id: string;
  name: string;
  type: AudioTrackType;
  uri: string;
  startFrame: number;
  endFrame: number;
  offsetMs: number;
  volume: number; // 0..1
  muted: boolean;
  solo?: boolean;
  loop?: boolean;
  durationMs?: number;
  waveform?: number[];
}

export interface Project {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: FPS;
  presetType: PresetCategory;
  dpi?: number;
  createdAt: number;
  updatedAt: number;
  frames: Frame[];
  audioTracks: AudioTrack[];
}

export interface ProjectMeta {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: FPS;
  presetType?: PresetCategory;
  createdAt: number;
  updatedAt: number;
  frameCount: number;
  coverUri?: string;
}

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  defaultFps: FPS;
  brushSize: number;
  onionPrev: number;
  onionNext: number;
  autoSaveIntervalSec: number;
  theme: ThemeMode;
}

export const FPS_OPTIONS: readonly FPS[] = [12, 24] as const;
export const CANVAS_MIN_SIZE = 64;
export const CANVAS_MAX_SIZE = 4096;
export const MAX_UNDO_STEPS = 50;
export const ONION_PREV_MAX = 3;
export const ONION_NEXT_MAX = 1;
export const ONION_OPACITY = 0.3;
export const AUTOSAVE_INTERVAL_SEC = 30;
export const MAX_AUDIO_TRACKS = 4;

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'ill-custom-2k', category: 'illustration', label: 'Custom', width: 2000, height: 2000, note: '2000x2000' },
  { id: 'ill-hd', category: 'illustration', label: 'HD', width: 1440, height: 3224, note: '1440x3224' },
  { id: 'ill-1-1-2k', category: 'illustration', label: '1:1 2K', width: 2048, height: 2048, note: '2048x2048' },
  { id: 'ill-3-4-2k', category: 'illustration', label: '3:4 2K', width: 1536, height: 2048, note: '1536x2048' },
  { id: 'ill-9-16-2k', category: 'illustration', label: '9:16 2K', width: 1080, height: 1920, note: '1080x1920' },
  { id: 'ill-x-header', category: 'illustration', label: 'X Header', width: 1500, height: 500, note: '1500x500' },
  { id: 'ill-chat-stamp', category: 'illustration', label: 'Chat Stamp', width: 370, height: 320, note: '370x320' },
  { id: 'ill-vertical', category: 'illustration', label: 'Vertical', width: 690, height: 4096, note: '690x4096' },
  { id: 'prt-manga', category: 'printing', label: 'Manga Manuscript', width: 2480, height: 3508, dpi: 300, note: 'A4 300dpi' },
  { id: 'prt-postcard-jp', category: 'printing', label: 'Postcard JP', width: 1181, height: 1748, dpi: 300, note: '1181x1748 300dpi' },
  { id: 'prt-a4-150', category: 'printing', label: 'A4', width: 1240, height: 1754, dpi: 150, note: '1240x1754 150dpi' },
  { id: 'prt-a5', category: 'printing', label: 'A5', width: 874, height: 1240, dpi: 150, note: '874x1240' },
  { id: 'prt-b4', category: 'printing', label: 'B4', width: 1476, height: 2085, dpi: 150, note: '1476x2085' },
  { id: 'prt-b5', category: 'printing', label: 'B5', width: 1039, height: 1476, dpi: 150, note: '1039x1476' },
  { id: 'prt-custom', category: 'printing', label: 'Custom', width: 1240, height: 1754, dpi: 150, note: 'Custom size' },
  { id: 'ani-1-1-lld', category: 'animation', label: '1:1 LLD', width: 640, height: 640, note: '640x640' },
  { id: 'ani-3-4-ld', category: 'animation', label: '3:4 LD', width: 640, height: 480, note: '640x480' },
  { id: 'ani-9-16-sd', category: 'animation', label: '9:16 SD', width: 1280, height: 720, note: '1280x720' },
  { id: 'ani-custom', category: 'animation', label: 'Custom', width: 1000, height: 1000, note: '1000x1000' },
  { id: 'pat-square', category: 'brushPattern', label: 'Square Pattern', width: 512, height: 512, note: '512x512 tile' },
  { id: 'pat-wide', category: 'brushPattern', label: 'Wide Pattern', width: 1024, height: 512, note: '1024x512 tile' },
  { id: 'pat-custom', category: 'brushPattern', label: 'Custom Pattern', width: 512, height: 512, note: 'Custom tile' },
];

export const PRESET_CATEGORY_LABELS: Record<PresetCategory, string> = {
  illustration: 'Illustration',
  printing: 'Printing',
  animation: 'Animation',
  brushPattern: 'Brush Pattern',
};
