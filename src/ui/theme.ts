import { useColorScheme } from 'react-native';

// Tokens of the approved prototype (2026-12-20). Every screen reads them, so a color changes here.
export const colors = {
  light: {
    text: '#1D1B26',
    textSecondary: '#6B6778',
    background: '#F6F4EF',
    card: '#FFFFFF',
    border: '#E7E3DA',
    accent: '#4F3BD6',
    accentSoft: '#ECE8FF',
    onAccent: '#FFFFFF',
    collected: '#0E7A52',
    collectedSoft: '#DDF3E9',
    expense: '#C02A4E',
    expenseSoft: '#FBE3E9',
    receivable: '#1D4F94',
    receivableSoft: '#E2EEFB',
    lost: '#4A4656',
    lostSoft: '#ECEAF0',
    overlay: 'rgba(29, 27, 38, 0.38)',
  },
  dark: {
    text: '#F1EEF8',
    textSecondary: '#ADA8BD',
    background: '#15131C',
    card: '#1F1C29',
    border: '#332F40',
    accent: '#A595FF',
    accentSoft: '#2C2550',
    onAccent: '#15102E',
    collected: '#5FD3A3',
    collectedSoft: '#173A2E',
    expense: '#FF8AA3',
    expenseSoft: '#3E1F2A',
    receivable: '#8DBDF5',
    receivableSoft: '#18324A',
    lost: '#C3BED0',
    lostSoft: '#2B2836',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

/** Each event gets its own color so the capture card and dashboards tell them apart. */
export const eventPalette = [
  { dot: '#E8930C', soft: '#FDEBCB', text: '#7A4300' },
  { dot: '#14A396', soft: '#D5F1EE', text: '#0B5F58' },
  { dot: '#D9488B', soft: '#FBE1EE', text: '#8A1F52' },
  { dot: '#3B82D6', soft: '#E2EEFB', text: '#1D4F94' },
] as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radii = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const minTouchTarget = 44;

export type ThemeColors = { readonly [K in keyof typeof colors.light]: string };

export function useThemeColors(): ThemeColors {
  return colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
