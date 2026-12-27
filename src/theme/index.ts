export interface Theme {
  mode: 'dark' | 'light';
  background: string;
  panel: string;
  panelAlt: string;
  panelRaised: string;
  border: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  text: string;
  textDim: string;
  textFaint: string;
  danger: string;
  success: string;
  canvasBackdrop: string;
  paper: string;
  overlay: string;
  onionPrev: string;
  onionNext: string;
}

/** OpenToonz-flavoured dark palette (default): bg #1E1E1E, panel #2D2D2D, accent #FF6B35. */
export const DARK_THEME: Theme = {
  mode: 'dark',
  background: '#1E1E1E',
  panel: '#2D2D2D',
  panelAlt: '#252525',
  panelRaised: '#383838',
  border: '#414141',
  accent: '#FF6B35',
  accentSoft: 'rgba(255,107,53,0.18)',
  onAccent: '#FFFFFF',
  text: '#F5F5F5',
  textDim: '#A8A8A8',
  textFaint: '#6F6F6F',
  danger: '#E5484D',
  success: '#46A758',
  canvasBackdrop: '#161616',
  paper: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.62)',
  onionPrev: '#FF3B30',
  onionNext: '#30D158',
};

export const LIGHT_THEME: Theme = {
  mode: 'light',
  background: '#EFEFEF',
  panel: '#FFFFFF',
  panelAlt: '#E6E6E6',
  panelRaised: '#F7F7F7',
  border: '#D2D2D2',
  accent: '#F05A1F',
  accentSoft: 'rgba(240,90,31,0.14)',
  onAccent: '#FFFFFF',
  text: '#1B1B1B',
  textDim: '#5B5B5B',
  textFaint: '#9B9B9B',
  danger: '#D93A40',
  success: '#2F8F46',
  canvasBackdrop: '#D8D8D8',
  paper: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.45)',
  onionPrev: '#E03131',
  onionNext: '#2F9E44',
};

export function getTheme(mode: 'dark' | 'light'): Theme {
  return mode === 'light' ? LIGHT_THEME : DARK_THEME;
}
