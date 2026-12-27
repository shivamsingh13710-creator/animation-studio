import type { Frame, Layer, Project, Stroke } from '../types';
import { uid } from './id';

export function createLayer(name = 'Layer 1'): Layer {
  return { id: uid('l'), name, visible: true, locked: false, opacity: 1, strokes: [] };
}

export function nextLayerName(layers: Layer[]): string {
  let max = 0;
  for (const layer of layers) {
    const match = /^Layer (\d+)$/.exec(layer.name.trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `Layer ${Math.max(layers.length, max) + 1}`;
}

export function createEmptyFrame(): Frame {
  return { id: uid('f'), layers: [createLayer('Layer 1')], holdCount: 1 };
}

export function cloneStroke(stroke: Stroke): Stroke {
  return { ...stroke, id: uid('s'), points: stroke.points.map((p) => ({ x: p.x, y: p.y, pressure: p.pressure })) };
}

export function cloneLayer(layer: Layer): Layer {
  return { ...layer, id: uid('l'), strokes: layer.strokes.map(cloneStroke) };
}

export function cloneFrame(frame: Frame): Frame {
  return { id: uid('f'), layers: frame.layers.map(cloneLayer), holdCount: frame.holdCount ?? 1 };
}

export function cloneProjectDocument(source: Project, newId: string, name: string, now: number): Project {
  return {
    id: newId,
    name,
    width: source.width,
    height: source.height,
    fps: source.fps,
    presetType: source.presetType ?? 'animation',
    dpi: source.dpi,
    createdAt: now,
    updatedAt: now,
    frames: source.frames.map(cloneFrame),
    audioTracks: (source.audioTracks ?? []).map((t) => ({ ...t, id: uid('a') })),
  };
}
