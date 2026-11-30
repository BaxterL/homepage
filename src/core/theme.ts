export type ThemeMode = 'void' | 'paper';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  fg: string;
  bgRgb: string;
  fgRgb: string;
  accent: string;
  accentRgb: string;
  accentSoft: string;
  lineAlpha: number;
  subtleAlpha: number;
}

export const KLEIN_BLUE = '#0A2EF5';

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  void: {
    mode: 'void',
    bg: '#060608',
    fg: '#F7F5F0',
    bgRgb: '6, 6, 8',
    fgRgb: '247, 245, 240',
    accent: KLEIN_BLUE,
    accentRgb: '10, 46, 245',
    accentSoft: 'rgba(10, 46, 245, 0.28)',
    lineAlpha: 0.24,
    subtleAlpha: 0.56,
  },
  paper: {
    mode: 'paper',
    bg: '#F2EFE9',
    fg: '#0B0B0E',
    bgRgb: '242, 239, 233',
    fgRgb: '11, 11, 14',
    accent: KLEIN_BLUE,
    accentRgb: '10, 46, 245',
    accentSoft: 'rgba(10, 46, 245, 0.22)',
    lineAlpha: 0.22,
    subtleAlpha: 0.56,
  },
};

export function rgba(rgb: string, alpha: number): string {
  return `rgba(${rgb}, ${alpha.toFixed(4)})`;
}
