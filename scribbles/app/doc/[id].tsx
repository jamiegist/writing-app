import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    AppState,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getItem, updateItem } from '../../src/db/items';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Theme } from '@/src/theme/theme';

const SAVE_DELAY = 800;
const IDLE_SHOW_DELAY = 750; // chrome returns this long after you stop typing
const MAX_COLUMN_WIDTH = 720;

function countWords(text: string): number {
    const trimmed = text.trim();
    return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

export default function Editor() {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();

    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [loaded, setLoaded] = useState(false);
    const [status, setStatus] = useState<'saved' | 'unsaved'>('saved');

    // Focus mode: one animated value drives the opacity of everything except the text
    const chrome = useRef(new Animated.Value(1)).current;
    const [chromeHidden, setChromeHidden] = useState(false);
    const hiddenRef = useRef(false);
    const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Refs hold the latest values so the debounced save never uses stale state
    const latest = useRef({ title: '', body: '' });
    const dirty = useRef({ title: false, body: false });
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const setChrome = useCallback(
        (visible: boolean) => {
            if (hiddenRef.current === !visible) return; // already in that state
            hiddenRef.current = !visible;
            setChromeHidden(!visible);
            Animated.timing(chrome, {
                toValue: visible ? 1 : 0,
                duration: visible ? 200 : 400,
                useNativeDriver: true,
            }).start();
        },
        [chrome]
    );

    const typingActivity = useCallback(() => {
        setChrome(false);
        if (idleTimer.current) clearTimeout(idleTimer.current);
        idleTimer.current = setTimeout(() => setChrome(true), IDLE_SHOW_DELAY);
    }, [setChrome]);

    const revealChrome = useCallback(() => {
        if (idleTimer.current) clearTimeout(idleTimer.current);
        setChrome(true);
    }, [setChrome]);

    useEffect(() => {
        return () => {
            if (idleTimer.current) clearTimeout(idleTimer.current);
        };
    }, []);

    const flush = useCallback(async () => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
        const changes: { title?: string; body?: string } = {};
        if (dirty.current.title && latest.current.title.trim() !== '') {
            changes.title = latest.current.title.trim();
        }
        if (dirty.current.body) {
            changes.body = latest.current.body;
        }
        if (changes.title === undefined && changes.body === undefined) {
            setStatus('saved');
            return;
        }
        const wasDirty = { ...dirty.current };
        dirty.current = { title: false, body: false };
        try {
            await updateItem(id, changes);
            setStatus('saved');
        } catch (e) {
            console.log('Save failed:', e);
            // Put the dirty flags back so the next attempt retries
            dirty.current = {
                title: dirty.current.title || wasDirty.title,
                body: dirty.current.body || wasDirty.body,
            };
            setStatus('unsaved');
        }
    }, [id]);

    const schedule = useCallback(() => {
        setStatus('unsaved');
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(flush, SAVE_DELAY);
    }, [flush]);

    // Load the document
    useEffect(() => {
        let cancelled = false;
        (async () => {
            const item = await getItem(id);
            if (cancelled || !item) return;
            latest.current = { title: item.title, body: item.body };
            setTitle(item.title);
            setBody(item.body);
            setLoaded(true);
        })();
        return () => {
            cancelled = true;
        };
    }, [id]);

    // Save when the app goes to the background, and when leaving the screen
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state !== 'active') flush();
        });
        return () => {
            sub.remove();
            flush();
        };
    }, [flush]);

    const onChangeBody = (text: string) => {
        setBody(text);
        latest.current.body = text;
        dirty.current.body = true;
        schedule();
        typingActivity();
    };

    const onChangeTitle = (text: string) => {
        setTitle(text);
        latest.current.title = text;
        dirty.current.title = true;
        schedule();
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={styles.column}>
                    <View>
                        <Animated.View
                            style={[
                                styles.topBar,
                                { opacity: chrome, pointerEvents: chromeHidden ? 'none' : 'auto' },
                            ]}
                        >
                            <Pressable onPress={() => router.back()} hitSlop={12}>
                                <Text style={styles.back}>‹ Back</Text>
                            </Pressable>
                            <Text style={styles.status}>
                                {status === 'saved' ? 'Saved' : 'Saving...'}
                            </Text>
                        </Animated.View>
                        {/* While the chrome is hidden, tapping the top strip brings it back */}
                        {chromeHidden && (
                            <Pressable style={StyleSheet.absoluteFill} onPress={revealChrome} />
                        )}
                    </View>

                    <TextInput
                        value={title}
                        onChangeText={onChangeTitle}
                        editable={loaded}
                        placeholder="Title"
                        placeholderTextColor={theme.colors.muted}
                        style={styles.title}
                        keyboardAppearance={theme.mode}
                        selectionColor={theme.colors.text}
                    />

                    <TextInput
                        multiline
                        value={body}
                        onChangeText={onChangeBody}
                        editable={loaded}
                        placeholder="Start writing..."
                        placeholderTextColor={theme.colors.muted}
                        style={styles.body}
                        keyboardAppearance={theme.mode}
                        selectionColor={theme.colors.text}
                    />

                    <Animated.Text style={[styles.count, { opacity: chrome }]}>
                        {countWords(body)} words
                    </Animated.Text>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const createStyles = (t: Theme) =>
    StyleSheet.create({
        container: { flex: 1, backgroundColor: t.colors.bg },
        // Caps the text width on big screens and centers it; no effect on a phone
        column: { flex: 1, width: '100%', maxWidth: MAX_COLUMN_WIDTH, alignSelf: 'center' },
        topBar: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingVertical: 8,
        },
        back: { fontSize: 17, color: t.colors.muted },
        status: { fontSize: 13, color: t.colors.muted },
        title: {
            fontSize: 26,
            fontWeight: '600',
            fontFamily: t.fonts.serif,
            color: t.colors.text,
            paddingHorizontal: 24,
            paddingVertical: 8,
        },
        body: {
            flex: 1,
            paddingHorizontal: 24,
            paddingTop: 8,
            fontSize: 18,
            lineHeight: 30,
            fontFamily: t.fonts.serif,
            color: t.colors.text,
            textAlignVertical: 'top',
        },
        count: {
            fontSize: 13,
            color: t.colors.muted,
            textAlign: 'right',
            paddingHorizontal: 24,
            paddingVertical: 8,
        },
    });