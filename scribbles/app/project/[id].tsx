import { useCallback, useState, useMemo } from 'react';
import { Alert, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View, Modal } from 'react-native';
import { Link, Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createItem, deleteItem, getFolderStats, getItem, listItems, updateItem, FolderStats, ItemSummary, ItemType, getAllFolders, moveItem, FolderRow, Item } from '../../src/db/items';
import { getProject } from '../../src/db/projects';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Theme } from '@/src/theme/theme';

type Choice = { id: string | null; title: string; depth: number };

// Flat, indented list of folders. Skipping the moving item also skips everything inside it.
function buildChoices(folders: FolderRow[], excludeId: string): Choice[] {
    const out: Choice[] = [{ id: null, title: 'Top level', depth: 0 }];
    const walk = (parent: string | null, depth: number) => {
        for (const f of folders) {
            if (f.parent_id !== parent || f.id === excludeId) continue;
            out.push({ id: f.id, title: f.title, depth });
            walk(f.id, depth + 1);
        }
    };
    walk(null, 1);
    return out;
}

export default function Binder() {
    const { id, parent } = useLocalSearchParams<{ id: string; parent?: string }>();
    const router = useRouter();
    const parentId = parent ?? null; // null = top level of the project

    const [headerTitle, setHeaderTitle] = useState('Binder');
    const [items, setItems] = useState<ItemSummary[]>([]);
    const [newTitle, setNewTitle] = useState('');
    const [stats, setStats] = useState<Record<string, FolderStats>>({});

    const [moving, setMoving] = useState<ItemSummary | null>(null);
    const [choices, setChoices] = useState<Choice[]>([]);

    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const startMove = async (item: ItemSummary) => {
        const folders = await getAllFolders(id);
        setChoices(buildChoices(folders, item.id));
        setMoving(item);
    };

    const finishMove = async (target: string | null) => {
        if (!moving) return;
        try {
            await moveItem(moving.id, target);
        } catch (e) {
            Alert.alert('Could not move', String(e));
        }
        setMoving(null);
        load();
    };

    const load = useCallback(async () => {
        // Header shows the folder's name when inside one, otherwise the project's
        if (parentId) {
            const folder = await getItem(parentId);
            if (folder) setHeaderTitle(folder.title);
        } else {
        const project = await getProject(id);
        if (project) setHeaderTitle(project.title);
        }
        setItems(await listItems(id, parentId));
        setStats(await getFolderStats(id, parentId));
    }, [id, parentId]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const add = async (type: ItemType) => {
        const title = newTitle.trim();
        if (!title) return;
        await createItem(id, parentId, type, title);
        setNewTitle('');
        load();
    };

    const rename = (item: ItemSummary) => {
        if (Platform.OS !== 'ios') {
            Alert.alert('Rename is not available on Android yet');
            return;
        }
        Alert.prompt(
            'Rename',
            undefined,
            async (text) => {
                const t = text?.trim();
                if (!t) return;
                await updateItem(item.id, { title: t });
                load();
            },
            'plain-text',
            item.title
        );
    };

    const confirmDelete = (item: ItemSummary) => {
        Alert.alert(
            `Delete "${item.title}"?`,
            item.type === 'folder' ? 'Everything inside it will be deleted too.' : undefined,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        await deleteItem(item.id);
                        load();
                    },
                },
            ]
        );
    };

    const openMenu = (item: ItemSummary) => {
        Alert.alert(item.title, undefined, [
            { text: 'Rename', onPress: () => rename(item) },
            { text: 'Move to...', onPress: () => startMove(item) },
            { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(item) },
            { text: 'Cancel', style: 'cancel' },
        ]);
    };


    return (
        <>
            <Stack.Screen options={{ title: headerTitle }} />
            <FlatList
                style={styles.list}
                contentInsetAdjustmentBehavior="automatic"
                keyboardShouldPersistTaps="handled"
                data={items}
                keyExtractor={(i) => i.id}
                ListHeaderComponent={
                    <View style={styles.addRow}>
                        <TextInput
                            value={newTitle}
                            onChangeText={setNewTitle}
                            placeholder="New Title"
                            placeholderTextColor={theme.colors.muted}
                            keyboardAppearance={theme.mode}
                            onSubmitEditing={() => add('doc')}
                            returnKeyType="done"
                            style={styles.input}
                        />
                        <Pressable onPress={() => add('doc')} style={styles.addButton}>
                            <Text style={styles.addButtonText}>📝 Doc</Text>
                        </Pressable>
                        <Pressable onPress={() => add('folder')} style={styles.addButton}>
                            <Text style={styles.addButtonText}>📁 Folder</Text>
                        </Pressable>
                    </View>
                }
                ListEmptyComponent={<Text style={styles.empty}>Nothing here yet.</Text>} renderItem={({ item }) =>
                item.type === 'doc' ? (
                    <Link href={`/doc/${item.id}`} asChild>
                    <Pressable style={styles.row} onLongPress={() => openMenu(item)}>
                        <Text style={styles.title}>📝 {item.title}</Text>
                        <Text style={styles.meta}>{item.word_count.toLocaleString()} words</Text>
                    </Pressable>
                    </Link>
                ) : (
                    <Pressable
                    style={styles.row}
                    onLongPress={() => openMenu(item)}
                    onPress={() =>
                        router.push({
                        pathname: '/project/[id]',
                        params: { id, parent: item.id },
                        })
                    }
                    >
                    <Text style={styles.title}>📁 {item.title}</Text>
                    <Text style={styles.meta}>
                        {stats[item.id]?.doc_count ?? 0}{' '}
                        {stats[item.id]?.doc_count === 1 ? 'doc' : 'docs'} ·{' '}
                        {(stats[item.id]?.total_words ?? 0).toLocaleString()} words
                    </Text>
                    </Pressable>
                )
                }
            />
            <Modal visible={moving !== null} animationType="slide" presentationStyle='pageSheet' onRequestClose={() => setMoving(null)}>
                <View style={styles.sheet}>
                    <View style={styles.sheetHeader}>
                        <Text style={styles.sheetTitle}>Move "{moving?.title}"</Text>
                        <Pressable onPress={() => setMoving(null)} hitSlop={12}>
                            <Text style={styles.sheetCancel}>Cancel</Text>
                        </Pressable>
                    </View>
                    <FlatList
                        data={choices}
                        keyExtractor={(c) => c.id ?? 'top'}
                        renderItem={({ item: c }) => (
                            <Pressable style={[styles.choice, { paddingLeft: 20 + c.depth * 20 }]} onPress={() => finishMove(c.id)}>
                                <Text style={styles.title}>{c.id ? `📁 ${c.title}` : c.title}</Text>
                            </Pressable>
                        )}
                    />
                </View>
            </Modal>
        </>
    );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    list: { flex: 1, backgroundColor: t.colors.bg },
    addRow: { flexDirection: 'row', padding: t.spacing.md, gap: t.spacing.sm },
    input: {
      flex: 1,
      minWidth: 120,
      height: 44,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingHorizontal: 12,
      fontSize: 16,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
    },
    addButton: {
      justifyContent: 'center',
      paddingHorizontal: 12,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accent,
    },
    addButtonText: { color: t.colors.onAccent, fontSize: 16, fontWeight: '600' },
     row: {
      padding: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.border,
    },
    title: { fontSize: 18, color: t.colors.text },
    meta: { fontSize: 13, color: t.colors.muted, marginTop: 4 },
    empty: { padding: 20, color: t.colors.muted },
    sheet: { flex: 1, paddingTop: 20, backgroundColor: t.colors.bg },
    sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
    sheetTitle: { fontSize: 17, fontWeight: '600', flexShrink: 1, color: t.colors.text },
    sheetCancel: { fontSize: 17, color: t.colors.muted },
    choice: { paddingVertical: 16, paddingRight: 20 },
  });