import { Platform } from 'react-native';

export const colors = {
  ink: {
    950: '#0a0d10',
    900: '#0f1216',
    850: '#13161b',
    800: '#181c22',
    700: '#20252c',
    600: '#2a3038',
    500: '#3a414b',
  },
  ember: {
    300: '#fdba74',
    400: '#fb923c',
    500: '#f59e0b',
    600: '#ea580c',
  },
  white: '#f5f5f4',
  neutral: {
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
  },
};

export const fonts = {
  sans: Platform.select({
    ios: 'Plus Jakarta Sans',
    android: 'Plus Jakarta Sans',
    default: 'Plus Jakarta Sans',
  })!,
  display: 'Fraunces',
  numeric: 'Space Grotesk',
  script: 'Allura',
};

export const radii = {
  card: 28,
  panel: 24,
  control: 16,
  pill: 999,
};

export const surfaces = {
  card: {
    backgroundColor: 'rgba(20, 23, 28, 0.42)',
    borderColor: 'rgba(255,255,255,0.11)',
    borderWidth: 1,
  } as const,
  inset: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
  } as const,
};
