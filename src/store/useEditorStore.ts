import { create } from 'zustand';

import type { AppSettings, AudioTrack, Frame, Project, Stroke, Tool } from '../types';
import { MAX_UNDO_STEPS } from '../types';
import { cloneFrame, createEmptyFrame, createLayer, nextLayerName } from '../utils/factories';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../utils/storage';

type FrameHistory = { past: Frame[]; future: Frame[] };

// Phase 2 compat: per-frame+layer undo/redo stacks (max 50). We keep frame snapshots
// (safe with existing Frame.layers model) keyed by `${frameId}::${layerId}`.
type StrokeStack = Stroke[][];

function cloneFrameShallow(frame: Frame): Frame {
  return {
    id: frame.id,
    holdCount: frame.holdCount,
    layers: frame.layers.map((l) => ({
      ...l,
      strokes: l.strokes.map((s) => ({
        ...s,
        points: s.points.map((p) => ({ x: p.x, y: p.y, pressure: p.pressure })),
      })),
    })),
  };
}

function pushHistory(map: Record<string, FrameHistory>, frameId: string, snapshot: Frame): Record<string, FrameHistory> {
  const prev = map[frameId] ?? { past: [], future: [] };
  const past = [...prev.past, snapshot];
  if (past.length > MAX_UNDO_STEPS) past.shift();
  return { ...map, [frameId]: { past, future: [] } };
}

function resolveActiveLayerId(frame: Frame | null, preferred: string | null): string | null {
  if (!frame || frame.layers.length === 0) return null;
  if (preferred && frame.layers.some((l) => l.id === preferred)) return preferred;
  const topmostVisibleUnlocked = [...frame.layers].reverse().find((l) => l.visible && !l.locked);
  return (topmostVisibleUnlocked ?? frame.layers[frame.layers.length - 1]).id;
}

function capStack(stack: StrokeStack): StrokeStack {
  if (stack.length <= MAX_UNDO_STEPS) return stack;
  return stack.slice(stack.length - MAX_UNDO_STEPS);
}

interface EditorStoreState {
  // --- persisted settings ---
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;

  // --- active document session ---
  project: Project | null;
  currentFrameIndex: number;

  // Phase 2 naming (aliases kept for existing screens)
  activeTool: Tool;
  currentTool: Tool;
  brushId: string;
  brushSize: number;
  activeColor: string;
  color: string;
  opacity: number;
  onionSkin: boolean;
  onionSkinEnabled: boolean;
  isPlaying: boolean;

  activeLayerId: string | null;
  dirty: boolean;
  lastSavedAt: number | null;

  // per-frame undo/redo (existing)
  history: Record<string, FrameHistory>;
  // per frame/layer stroke stacks (Phase 2 API)
  undoStack: Record<string, StrokeStack>;
  redoStack: Record<string, StrokeStack>;

  // actions
  openProject: (project: Project) => void;
  closeProject: () => void;
  setProject: (project: Project | null) => void;
  setCurrentFrameIndex: (index: number) => void;
  setCurrentFrame: (index: number) => void;
  nextFrame: () => void;
  prevFrame: () => void;

  setActiveTool: (tool: Tool) => void;
  setTool: (tool: Tool) => void;
  setBrush: (brushId: string) => void;
  setActiveColor: (color: string) => void;
  setColor: (color: string) => void;
  setBrushSize: (size: number) => void;
  setSize: (size: number) => void;
  setOpacity: (opacity: number) => void;
  toggleOnionSkin: () => void;
  toggleOnion: () => void;
  setOnionSkinEnabled: (value: boolean) => void;
  setIsPlaying: (value: boolean) => void;
  setActiveLayerId: (layerId: string) => void;
  setActiveLayer: (id: string) => void;
  markSaved: (when?: number) => void;
  setDirty: (dirty: boolean) => void;

  /** Commit a finished stroke to the active layer of the current frame. */
  commitStroke: (stroke: Stroke) => void;
  commitStrokeToLayer: (layerId: string, stroke: Stroke) => void;
  addStrokeToActiveCel: (stroke: Stroke) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // layer operations (current frame)
  addLayer: () => void;
  deleteLayer: (layerId: string) => void;
  toggleLayerVisible: (layerId: string) => void;
  toggleLayerLocked: (layerId: string) => void;
  moveLayer: (layerId: string, direction: 'up' | 'down') => void;
  renameLayer: (layerId: string, name: string) => void;

  // frame operations
  addFrame: () => void;
  duplicateFrame: (index?: number) => void;
  deleteFrame: (index?: number) => void;

  // audio
  addAudioTrack: (track: AudioTrack) => void;
  updateAudioTrack: (trackId: string, patch: Partial<AudioTrack>) => void;
  removeAudioTrack: (trackId: string) => void;
  setAudioTracks: (tracks: AudioTrack[]) => void;
}

const initialSettings = loadSettings();

export const useEditorStore = create<EditorStoreState>()((set, get) => ({
  settings: initialSettings,
  project: null,
  currentFrameIndex: 0,

  activeTool: 'brush',
  currentTool: 'brush',
  brushId: 'dip_hard',
  brushSize: initialSettings.brushSize ?? 3,
  activeColor: '#000000',
  color: '#000000',
  opacity: 1,
  onionSkin: initialSettings.onionPrev > 0 || initialSettings.onionNext > 0,
  onionSkinEnabled: initialSettings.onionPrev > 0 || initialSettings.onionNext > 0,
  isPlaying: false,

  activeLayerId: null,
  dirty: false,
  lastSavedAt: null,
  history: {},
  undoStack: {},
  redoStack: {},

  setSettings: (patch) => {
    const next: AppSettings = { ...get().settings, ...patch };
    set({ settings: next, brushSize: next.brushSize, onionSkin: next.onionPrev > 0 || next.onionNext > 0, onionSkinEnabled: next.onionPrev > 0 || next.onionNext > 0 });
    saveSettings(next);
  },
  resetSettings: () => {
    const next = { ...DEFAULT_SETTINGS };
    set({ settings: next, brushSize: next.brushSize, onionSkin: next.onionPrev > 0 || next.onionNext > 0, onionSkinEnabled: next.onionPrev > 0 || next.onionNext > 0 });
    saveSettings(next);
  },

  openProject: (project) => {
    const frame = project.frames[0] ?? null;
    set({
      project,
      currentFrameIndex: 0,
      activeLayerId: resolveActiveLayerId(frame, null),
      dirty: false,
      lastSavedAt: Date.now(),
      history: {},
      undoStack: {},
      redoStack: {},
      isPlaying: false,
    });
  },

  closeProject: () => set({ project: null, currentFrameIndex: 0, activeLayerId: null, dirty: false, lastSavedAt: null, history: {}, undoStack: {}, redoStack: {}, isPlaying: false }),
  setProject: (project) => {
    if (!project) { get().closeProject(); return; }
    const frame = project.frames[Math.min(get().currentFrameIndex, project.frames.length - 1)] ?? project.frames[0] ?? null;
    set({ project, activeLayerId: resolveActiveLayerId(frame, get().activeLayerId) });
  },

  setCurrentFrameIndex: (index) => {
    const { project } = get();
    if (!project) return;
    const clamped = Math.max(0, Math.min(index, project.frames.length - 1));
    const frame = project.frames[clamped] ?? null;
    set({ currentFrameIndex: clamped, activeLayerId: resolveActiveLayerId(frame, get().activeLayerId) });
  },
  setCurrentFrame: (index) => get().setCurrentFrameIndex(index),
  nextFrame: () => { const { project, currentFrameIndex } = get(); if (project) get().setCurrentFrameIndex(Math.min(project.frames.length - 1, currentFrameIndex + 1)); },
  prevFrame: () => { const { currentFrameIndex } = get(); get().setCurrentFrameIndex(Math.max(0, currentFrameIndex - 1)); },

  setActiveTool: (activeTool) => set({ activeTool, currentTool: activeTool }),
  setTool: (tool) => set({ activeTool: tool, currentTool: tool }),
  setBrush: (brushId) => set({ brushId }),
  setActiveColor: (activeColor) => set({ activeColor, color: activeColor }),
  setColor: (color) => set({ activeColor: color, color }),
  setBrushSize: (size) => {
    const brushSize = Math.max(1, Math.min(200, Math.round(size * 10) / 10));
    set({ brushSize });
    const settings = { ...get().settings, brushSize };
    set({ settings });
    saveSettings(settings);
  },
  setSize: (size) => get().setBrushSize(size),
  setOpacity: (opacity) => set({ opacity: Math.max(0, Math.min(1, opacity)) }),
  toggleOnionSkin: () => set((s) => ({ onionSkin: !s.onionSkin, onionSkinEnabled: !s.onionSkinEnabled })),
  toggleOnion: () => get().toggleOnionSkin(),
  setOnionSkinEnabled: (value) => set({ onionSkin: value, onionSkinEnabled: value }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setActiveLayerId: (activeLayerId) => set({ activeLayerId }),
  setActiveLayer: (id) => set({ activeLayerId: id }),
  markSaved: (when = Date.now()) => set({ dirty: false, lastSavedAt: when }),
  setDirty: (dirty) => set({ dirty }),

  commitStrokeToLayer: (layerId, stroke) => {
    const { project, currentFrameIndex, history, undoStack } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const layer = frame.layers.find((l) => l.id === layerId);
    if (!layer || layer.locked || !layer.visible) return;

    const snapshot = cloneFrameShallow(frame);
    const nextHistory = pushHistory(history, frame.id, snapshot);

    // per-frame+layer stack (stores previous stroke lists)
    const key = `${frame.id}::${layerId}`;
    const prevStrokes = layer.strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) }));
    const nextUndoStack = { ...undoStack, [key]: capStack([...(undoStack[key] ?? []), prevStrokes]) };
    const nextRedoStack = { ...get().redoStack, [key]: [] };

    const nextFrame: Frame = {
      ...frame,
      layers: frame.layers.map((l) => (l.id === layerId ? { ...l, strokes: [...l.strokes, stroke] } : l)),
    };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({
      project: { ...project, frames: nextFrames, updatedAt: Date.now() },
      history: nextHistory,
      undoStack: nextUndoStack,
      redoStack: nextRedoStack,
      dirty: true,
    });
  },

  commitStroke: (stroke) => {
    const { activeLayerId } = get();
    if (!activeLayerId) return;
    get().commitStrokeToLayer(activeLayerId, stroke);
  },
  addStrokeToActiveCel: (stroke) => get().commitStroke(stroke),

  undo: () => {
    const { project, currentFrameIndex, history, activeLayerId, undoStack, redoStack } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const layerId = resolveActiveLayerId(frame, activeLayerId);
    const key = layerId ? `${frame.id}::${layerId}` : '';
    const layerStack = key ? (undoStack[key] ?? []) : [];

    // Prefer layer-level undo when available (Phase 2 spec)
    if (layerId && layerStack.length > 0) {
      const layer = frame.layers.find((l) => l.id === layerId);
      if (!layer) return;
      const prevStrokes = layerStack[layerStack.length - 1];
      const nextUndo = { ...undoStack, [key]: layerStack.slice(0, -1) };
      const nextRedo = { ...redoStack, [key]: capStack([...(redoStack[key] ?? []), layer.strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) }))]) };
      const snapshot = cloneFrameShallow(frame);
      const nextHistory = pushHistory(history, frame.id, snapshot);
      const nextFrame: Frame = { ...frame, layers: frame.layers.map((l) => (l.id === layerId ? { ...l, strokes: prevStrokes } : l)) };
      const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
      set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: nextHistory, undoStack: nextUndo, redoStack: nextRedo, dirty: true });
      return;
    }

    // Fallback: frame snapshot undo
    const h = history[frame.id];
    if (!h || h.past.length === 0) return;
    const prev = h.past[h.past.length - 1];
    const newPast = h.past.slice(0, -1);
    const newFuture = [cloneFrameShallow(frame), ...h.future].slice(0, MAX_UNDO_STEPS);
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? prev : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: { ...history, [frame.id]: { past: newPast, future: newFuture } }, activeLayerId: resolveActiveLayerId(prev, activeLayerId), dirty: true });
  },

  redo: () => {
    const { project, currentFrameIndex, history, activeLayerId, undoStack, redoStack } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const layerId = resolveActiveLayerId(frame, activeLayerId);
    const key = layerId ? `${frame.id}::${layerId}` : '';
    const layerStack = key ? (redoStack[key] ?? []) : [];

    if (layerId && layerStack.length > 0) {
      const layer = frame.layers.find((l) => l.id === layerId);
      if (!layer) return;
      const nextStrokes = layerStack[layerStack.length - 1];
      const nextRedo = { ...redoStack, [key]: layerStack.slice(0, -1) };
      const nextUndo = { ...undoStack, [key]: capStack([...(undoStack[key] ?? []), layer.strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) }))]) };
      const snapshot = cloneFrameShallow(frame);
      const nextHistory = pushHistory(history, frame.id, snapshot);
      const nextFrame: Frame = { ...frame, layers: frame.layers.map((l) => (l.id === layerId ? { ...l, strokes: nextStrokes } : l)) };
      const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
      set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: nextHistory, undoStack: nextUndo, redoStack: nextRedo, dirty: true });
      return;
    }

    const h = history[frame.id];
    if (!h || h.future.length === 0) return;
    const next = h.future[0];
    const newFuture = h.future.slice(1);
    const newPast = [...h.past, cloneFrameShallow(frame)].slice(-MAX_UNDO_STEPS);
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? next : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: { ...history, [frame.id]: { past: newPast, future: newFuture } }, activeLayerId: resolveActiveLayerId(next, activeLayerId), dirty: true });
  },

  canUndo: () => {
    const { project, currentFrameIndex, history, activeLayerId, undoStack } = get();
    const frame = project?.frames[currentFrameIndex];
    if (!frame) return false;
    const layerId = resolveActiveLayerId(frame, activeLayerId);
    const key = layerId ? `${frame.id}::${layerId}` : '';
    return (key && (undoStack[key]?.length ?? 0) > 0) || (history[frame.id]?.past.length ?? 0) > 0;
  },
  canRedo: () => {
    const { project, currentFrameIndex, history, activeLayerId, redoStack } = get();
    const frame = project?.frames[currentFrameIndex];
    if (!frame) return false;
    const layerId = resolveActiveLayerId(frame, activeLayerId);
    const key = layerId ? `${frame.id}::${layerId}` : '';
    return (key && (redoStack[key]?.length ?? 0) > 0) || (history[frame.id]?.future.length ?? 0) > 0;
  },

  addLayer: () => {
    const { project, currentFrameIndex, history } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const snapshot = cloneFrameShallow(frame);
    const nextHistory = pushHistory(history, frame.id, snapshot);
    const layer = createLayer(nextLayerName(frame.layers));
    const nextFrame: Frame = { ...frame, layers: [...frame.layers, layer] };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: nextHistory, activeLayerId: layer.id, dirty: true });
  },

  deleteLayer: (layerId) => {
    const { project, currentFrameIndex, history, activeLayerId } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame || frame.layers.length <= 1) return;
    if (!frame.layers.some((l) => l.id === layerId)) return;
    const snapshot = cloneFrameShallow(frame);
    const nextHistory = pushHistory(history, frame.id, snapshot);
    const nextLayers = frame.layers.filter((l) => l.id !== layerId);
    const nextFrame: Frame = { ...frame, layers: nextLayers };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: nextHistory, activeLayerId: activeLayerId === layerId ? resolveActiveLayerId(nextFrame, null) : activeLayerId, dirty: true });
  },

  toggleLayerVisible: (layerId) => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const nextFrame: Frame = { ...frame, layers: frame.layers.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l)) };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, dirty: true });
  },

  toggleLayerLocked: (layerId) => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const nextFrame: Frame = { ...frame, layers: frame.layers.map((l) => (l.id === layerId ? { ...l, locked: !l.locked } : l)) };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, dirty: true });
  },

  moveLayer: (layerId, direction) => {
    const { project, currentFrameIndex, history } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const idx = frame.layers.findIndex((l) => l.id === layerId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= frame.layers.length) return;
    const snapshot = cloneFrameShallow(frame);
    const nextHistory = pushHistory(history, frame.id, snapshot);
    const nextLayers = [...frame.layers];
    const [item] = nextLayers.splice(idx, 1);
    nextLayers.splice(targetIdx, 0, item);
    const nextFrame: Frame = { ...frame, layers: nextLayers };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, history: nextHistory, dirty: true });
  },

  renameLayer: (layerId, name) => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    const frame = project.frames[currentFrameIndex];
    if (!frame) return;
    const clean = name.trim().slice(0, 32);
    if (!clean) return;
    const nextFrame: Frame = { ...frame, layers: frame.layers.map((l) => (l.id === layerId ? { ...l, name: clean } : l)) };
    const nextFrames = project.frames.map((f, i) => (i === currentFrameIndex ? nextFrame : f));
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, dirty: true });
  },

  addFrame: () => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    const frame = createEmptyFrame();
    const nextFrames = [...project.frames];
    const insertAt = Math.min(currentFrameIndex + 1, nextFrames.length);
    nextFrames.splice(insertAt, 0, frame);
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, currentFrameIndex: insertAt, activeLayerId: frame.layers[0]?.id ?? null, dirty: true });
  },

  duplicateFrame: (index) => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    const srcIndex = typeof index === 'number' ? index : currentFrameIndex;
    const src = project.frames[srcIndex];
    if (!src) return;
    const copy = cloneFrame(src);
    const nextFrames = [...project.frames];
    nextFrames.splice(srcIndex + 1, 0, copy);
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, currentFrameIndex: srcIndex + 1, activeLayerId: resolveActiveLayerId(copy, null), dirty: true });
  },

  deleteFrame: (index) => {
    const { project, currentFrameIndex } = get();
    if (!project) return;
    if (project.frames.length <= 1) return;
    const target = typeof index === 'number' ? index : currentFrameIndex;
    if (target < 0 || target >= project.frames.length) return;
    const nextFrames = project.frames.filter((_, i) => i !== target);
    const nextIndex = Math.max(0, Math.min(target, nextFrames.length - 1));
    const nextFrame = nextFrames[nextIndex] ?? null;
    set({ project: { ...project, frames: nextFrames, updatedAt: Date.now() }, currentFrameIndex: nextIndex, activeLayerId: resolveActiveLayerId(nextFrame, get().activeLayerId), dirty: true });
  },

  // ------------------------ Audio ------------------------
  addAudioTrack: (track) => {
    const { project } = get();
    if (!project) return;
    const next = [...(project.audioTracks ?? []), track];
    set({ project: { ...project, audioTracks: next, updatedAt: Date.now() }, dirty: true });
  },
  updateAudioTrack: (trackId, patch) => {
    const { project } = get();
    if (!project) return;
    const next = (project.audioTracks ?? []).map((t) => (t.id === trackId ? { ...t, ...patch } : t));
    set({ project: { ...project, audioTracks: next, updatedAt: Date.now() }, dirty: true });
  },
  removeAudioTrack: (trackId) => {
    const { project } = get();
    if (!project) return;
    const next = (project.audioTracks ?? []).filter((t) => t.id !== trackId);
    set({ project: { ...project, audioTracks: next, updatedAt: Date.now() }, dirty: true });
  },
  setAudioTracks: (tracks) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, audioTracks: tracks, updatedAt: Date.now() }, dirty: true });
  },
}));

export type { FrameHistory };
