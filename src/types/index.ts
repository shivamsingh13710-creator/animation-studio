export type CanvasPresetId = 'square' | 'landscape' | 'story';

export interface CanvasPreset {
  id: CanvasPresetId;
  name: string;
  width: number;
  height: number;
  description: string;
}

export interface AnimationProject {
  id: string;
  name: string;
  presetId: CanvasPresetId;
  width: number;
  height: number;
  fps: number;
  durationSeconds: number;
  backgroundColor: string;
  createdAt: string;
  updatedAt: string;
}
