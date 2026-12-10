import { Platform } from 'react-native';

export const colors = {
  background: "#F7F9FC",
  surface: "#FFFFFF",
  surfaceMuted: "#FFFFFF",
  text: "#172033",
  textMuted: "#667085",
  gold: "#2F5FFF",
  goldAccent: "#2F5FFF",
  border: "#E4E7EC",
  danger: "#D92D20",
};

export const spacing = {
  screen: 20,
  radius: 22,
};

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
    sans: 'Inter',
    serif: 'serif',
    rounded: 'Inter',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});
