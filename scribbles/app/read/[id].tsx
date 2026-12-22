import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getTree, TreeEntry } from '@/src/db/items';
import { EmptyState } from '@/src/components/EmptyState';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Theme } from '@/src/theme/theme';

export default function Read() {
    const { id, parent, title } = useLocalSearchParams<{
        id: string;
        parent?: string;
        title?: string;
    }>();
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [entries, setEntries] = useState<TreeEntry[]>([]);
    const [loading, setLoading] = useState(true);

    useFocusEffect(
        useCallback(() => {
            (async () => {
                setEntries(await getTree(id, parent ?? null));
                setLoading(false);
            })();
        }, [id, parent])
    );

    const totalWords = useMemo(
        () => entries.reduce((n, e) => n + (e.type === 'doc' ? e.word_count : 0), 0),
        [entries]
    );

    return (
        <>
            <Stack.Screen options={{ title: title ?? 'Read' }} />
            <FlatList
                style={styles.list}
                contentContainerStyle={styles.content}
                contentInsetAdjustmentBehavior="automatic"
                data={entries}
                keyExtractor={(e) => e.id}
                initialNumToRender={6}
                windowSize={7}
                ListHeaderComponent={
                    entries.length > 0 ? (
                        <View style={styles.column}>
                            <Text style={styles.total}>{totalWords.toLocaleString()} words</Text>
                        </View>
                    ) : undefined
                }
                ListEmptyComponent={
                    loading ? undefined : (
                        <EmptyState
                            icon="book-outline"
                            title="Nothing to read yet"
                            hint="Add some documents and they'll appear here in order."
                        />
                    )
                }
                renderItem={({ item }) => (
                    <View style={styles.column}>
                        {item.type === 'folder' ? (
                            <Text
                                style={[
                                    styles.folder,
                                    { fontSize: Math.max(22, 32 - item.depth * 4) },
                                ]}
                            >
                                {item.title}
                            </Text>
                        ) : (
                            <>
                                <Text style={styles.docTitle}>{item.title}</Text>
                                {item.body.trim() !== '' && (
                                    <Text style={styles.body} selectable>
                                        {item.body.trim()}
                                    </Text>
                                )}
                            </>
                        )}
                    </View>
                )}
            />
        </>
    );
}

const createStyles = (t: Theme) =>
    StyleSheet.create({
        list: { flex: 1, backgroundColor: t.colors.bg },
        content: { paddingBottom: 80 },
        // Caps line width on big screens, centered; no effect on a phone
        column: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 24 },
        total: { fontSize: 13, color: t.colors.muted, paddingTop: 12 },
        folder: {
            fontFamily: t.fonts.serif,
            fontWeight: '700',
            color: t.colors.text,
            marginTop: 48,
            marginBottom: 12,
        },
        docTitle: {
            fontFamily: t.fonts.serif,
            fontSize: 20,
            fontWeight: '600',
            color: t.colors.text,
            marginTop: 32,
            marginBottom: 10,
        },
        body: {
            fontFamily: t.fonts.serif,
            fontSize: 18,
            lineHeight: 30,
            color: t.colors.text,
        },
    });