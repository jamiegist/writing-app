import { Platform } from "react-native";

export type ThemeMode = 'dark' | 'light' | 'system';

export type Theme = {
    mode: 'dark' | 'light';
    colors: {
        bg: string;
        surface: string;
        text: string;
        muted: string;
        border: string;
        accent: string;
        onAccent: string;
        danger: string;
    };
    spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
    radius: { sm: number; md: number };
    fonts: { serif: string; sans: string | undefined };
};

const shared = {
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
    radius: { sm: 6, md: 10 },
    fonts: {
        serif: Platform.select({ ios: 'Georgia', default: 'serif' }) as string,
        sans: undefined,
    },
};

export const darkTheme: Theme = {
    mode: 'dark',
    colors: {
        bg: '#0E0E0F',
        surface: '#18181A',
        text: '#E8E6E3',
        muted: '#A6A6AB',
        border: '#2A2A2D',
        accent: '#E8E6E3',
        onAccent: '#0E0E0F',
        danger: '#E5484D',
    },
    ...shared,
};

export const lightTheme: Theme = {
    mode: 'light',
    colors: {
        bg: '#FAFAF8',
        surface: '#F0EFEC',
        text: '#1A1A1A',
        muted: '#77777B',
        border: '#E2E0DB',
        accent: '#1A1A1A',
        onAccent: '#FAFAF8',
        danger: '#D93036',
    },
    ...shared,
};