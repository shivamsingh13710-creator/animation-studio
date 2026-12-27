import type { BrushPreset, CanvasPreset, PresetCategory } from '../types';

export const CANVAS_PRESETS: CanvasPreset[] = [
  // Illustration
  { id: 'ill_custom', label: 'Custom', width: 2000, height: 2000, category: 'illustration', editable: true, note: '2000x2000' },
  { id: 'ill_hd', label: 'HD (Quality)', width: 1440, height: 3224, category: 'illustration', note: '1440x3224' },
  { id: 'ill_1_1_2k', label: '1 : 1 (2K)', width: 2048, height: 2048, category: 'illustration', note: '2048x2048' },
  { id: 'ill_3_4_2k', label: '3 : 4 (2K)', width: 1536, height: 2048, category: 'illustration', note: '1536x2048' },
  { id: 'ill_9_16_2k', label: '9 : 16 (2K)', width: 1080, height: 1920, category: 'illustration', note: '1080x1920' },
  { id: 'ill_x_header', label: 'X Header', width: 1500, height: 500, category: 'illustration', note: '1500x500' },
  { id: 'ill_chat_stamp', label: 'Chat Stamp', width: 370, height: 320, category: 'illustration', note: '370x320' },
  { id: 'ill_vertical', label: 'Vertical', width: 690, height: 4096, category: 'illustration', note: '690x4096' },

  // Printing
  { id: 'print_manga', label: 'Manga Manuscript', width: 1350, height: 1920, dpi: 300, category: 'printing', note: '1350x1920 300dpi' },
  { id: 'print_postcard', label: 'Postcard (JP)', width: 1181, height: 1748, dpi: 300, category: 'printing', note: '1181x1748 300dpi' },
  { id: 'print_a4', label: 'A4', width: 1240, height: 1754, dpi: 150, category: 'printing', note: '1240x1754 150dpi' },
  { id: 'print_a5', label: 'A5', width: 874, height: 1240, dpi: 150, category: 'printing', note: '874x1240 150dpi' },
  { id: 'print_b4', label: 'B4', width: 1476, height: 2085, dpi: 150, category: 'printing', note: '1476x2085 150dpi' },
  { id: 'print_b5', label: 'B5', width: 1039, height: 1476, dpi: 150, category: 'printing', note: '1039x1476 150dpi' },
  { id: 'print_custom', label: 'Custom', width: 1378, height: 1378, dpi: 350, category: 'printing', editable: true, note: 'Custom size' },

  // Animation
  { id: 'anim_lld', label: '1 : 1 (LLD)', width: 640, height: 640, category: 'animation', isAnimation: true, note: '640x640' },
  { id: 'anim_ld', label: '3 : 4 (LD)', width: 640, height: 480, category: 'animation', isAnimation: true, note: '640x480' },
  { id: 'anim_sd', label: '9 : 16 (SD)', width: 1280, height: 720, category: 'animation', isAnimation: true, note: '1280x720' },
  { id: 'anim_custom', label: 'Custom', width: 1000, height: 1000, category: 'animation', isAnimation: true, editable: true, note: 'Custom size' },

  // Brush Pattern (kept for existing category support)
  { id: 'pat_square', label: 'Square Pattern', width: 512, height: 512, category: 'brushPattern', note: '512x512 tile' },
  { id: 'pat_wide', label: 'Wide Pattern', width: 1024, height: 512, category: 'brushPattern', note: '1024x512 tile' },
  { id: 'pat_custom', label: 'Custom Pattern', width: 512, height: 512, category: 'brushPattern', editable: true, note: 'Custom tile' },
];

export const PRESET_CATEGORY_LABELS: Record<PresetCategory, string> = {
  illustration: 'Illustration',
  printing: 'Printing',
  animation: 'Animation',
  brushPattern: 'Brush Pattern',
};

export const DEFAULT_PRESET_BY_CATEGORY: Record<PresetCategory, string> = {
  illustration: 'ill_9_16_2k',
  printing: 'print_a4',
  animation: 'anim_sd',
  brushPattern: 'pat_square',
};

export function getPresetById(id: string): CanvasPreset | undefined {
  return CANVAS_PRESETS.find((p) => p.id === id);
}

export function presetsForCategory(category: PresetCategory): CanvasPreset[] {
  return CANVAS_PRESETS.filter((p) => p.category === category);
}

export const DEFAULT_BRUSHES: BrushPreset[] = [
  { id: 'dip_soft', name: 'Dip Pen (Soft)', category: 'Ink', type: 'soft', defaultSize: 3.0, defaultOpacity: 1 },
  { id: 'dip_hard', name: 'Dip Pen (Hard)', category: 'Ink', type: 'solid', defaultSize: 3.0, defaultOpacity: 1 },
  { id: 'dip_bleed', name: 'Dip Pen (Bleed)', category: 'Ink', type: 'texture', defaultSize: 3.0, defaultOpacity: 1 },
  { id: 'felt_soft', name: 'Felt Tip Pen (Soft)', category: 'Ink', type: 'soft', defaultSize: 8.0, defaultOpacity: 1 },
  { id: 'felt_hard', name: 'Felt Tip Pen (Hard)', category: 'Ink', type: 'solid', defaultSize: 8.0, defaultOpacity: 1 },
  { id: 'pen_fade', name: 'Pen (Fade)', category: 'Ink', type: 'tapered', defaultSize: 48.0, defaultOpacity: 1 },
  { id: 'impasto_flat', name: 'Impasto Brush - Flat', category: 'Paint', type: 'texture', defaultSize: 48.0, defaultOpacity: 1 },
];

export const DEFAULT_FPS_OPTIONS = [8, 12, 24, 30] as const;
