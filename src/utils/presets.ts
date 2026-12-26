import type { CanvasPreset } from '../types';

export const CANVAS_PRESETS: CanvasPreset[] = [
  {
    id: 'square',
    name: 'Square',
    width: 1080,
    height: 1080,
    description: 'Social posts',
  },
  {
    id: 'landscape',
    name: 'Landscape',
    width: 1920,
    height: 1080,
    description: 'Video & presentations',
  },
  {
    id: 'story',
    name: 'Story',
    width: 1080,
    height: 1920,
    description: 'Stories & reels',
  },
];

export const DEFAULT_FPS = 30;
export const DEFAULT_DURATION_SECONDS = 5;
export const DEFAULT_BACKGROUND_COLOR = '#171923';
