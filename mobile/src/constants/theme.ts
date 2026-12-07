/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Same brand tokens as frontend/app/globals.css — kept in sync by hand since
// the two apps don't share a build step.
export const Brand = {
  navy: '#1B3A5C',
  amber: '#E8A33D',
  green: '#2F9E6E',
  rust: '#C4522E',
  paper: '#F6F5F1',
  white: '#FFFFFF',
  textPrimary: '#1B3A5C',
  textSecondary: '#5A6A7A',
  textMuted: '#8C9BAB',
  border: '#E0DDD6',
} as const;

export const Colors = {
  light: {
    text: Brand.textPrimary,
    background: Brand.paper,
    backgroundElement: Brand.white,
    backgroundSelected: '#EAE6DC',
    textSecondary: Brand.textSecondary,
  },
  dark: {
    text: '#F3F1EC',
    background: '#15232F',
    backgroundElement: '#1E3246',
    backgroundSelected: '#2A415A',
    textSecondary: '#9FB0BD',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
