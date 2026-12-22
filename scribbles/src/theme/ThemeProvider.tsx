import * as SystemUI from 'expo-system-ui';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { getSetting, setSetting } from '../db/settings';
import { darkTheme, lightTheme, Theme, ThemeMode } from './theme';

type Ctx = { theme: Theme; mode: ThemeMode; setMode: (m: ThemeMode) => void };

const ThemeContext = createContext<Ctx>({
    theme: darkTheme,
    mode: 'dark',
    setMode: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [mode, setModeState] = useState<ThemeMode>('dark');
    const [ready, setReady] = useState(false);
    const system = useColorScheme();

    useEffect(() => {
        (async () => {
            try {
                const saved = await getSetting('theme');
                if (saved === 'dark' || saved === 'light' || saved === 'system') setModeState(saved);
            } catch (e) {
                console.log('Could not load theme:', e);
            }
            setReady(true);
        })();
    }, []);

    // Make native pieces (alerts, keyboards, modals) match the chosen mode
    useEffect(() => {
        Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
    }, [mode]);

    const setMode = (m: ThemeMode) => {
        setModeState(m);
        setSetting('theme', m).catch((e) => console.log('Could not save theme:', e));
    };

    const resolved = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
    const theme = resolved === 'light' ? lightTheme : darkTheme;

    useEffect(() => {
        SystemUI.setBackgroundColorAsync(theme.colors.bg);
    }, [theme]);

    const value = useMemo(() => ({ theme, mode, setMode }), [theme, mode]);

    if (!ready) return null; // avoids flash of the wrong theme

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext).theme;
export const useThemeMode = () => {
    const { mode, setMode } = useContext(ThemeContext);
    return { mode, setMode };
};