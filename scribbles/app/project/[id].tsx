import { useCallback, useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { Link, Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
    createItem,
    deleteItem,
    getAllFolders,
    getFolderStats,
    getItem,
    listItems,
    moveItem,
    reorderItem,
    updateItem,
    FolderRow,
    FolderStats,
    ItemSummary,
    ItemType,
} from '../../src/db/items';
import { getProject } from '../../src/db/projects';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Theme } from '@/src/theme/theme';
import { EmptyState } from '@/src/components/EmptyState';
import { exportTree } from '@/src/export';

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

    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [headerTitle, setHeaderTitle] = useState('Binder');
    const [items, setItems] = useState<ItemSummary[]>([]);
    const [newTitle, setNewTitle] = useState('');
    const [stats, setStats] = useState<Record<string, FolderStats>>({});
    const [moving, setMoving] = useState<ItemSummary | null>(null);
    const [choices, setChoices] = useState<Choice[]>([]);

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

    // Move one step up or down within this level
    const shift = async (item: ItemSummary, direction: -1 | 1) => {
        const i = items.findIndex((x) => x.id === item.id);
        if (i < 0) return;
        try {
            if (direction === -1 && i > 0) {
                await reorderItem(item.id, items[i - 2]?.id ?? null, items[i - 1].id);
            } else if (direction === 1 && i < items.length - 1) {
                await reorderItem(item.id, items[i + 1].id, items[i + 2]?.id ?? null);
            }
        } catch (e) {
            Alert.alert('Could not reorder', String(e));
        }
        load();
    };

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

    const openRead = (rootId: string | null, title: string) => {
        router.push({
            pathname: '/read/[id]',
            params: { id, title, ...(rootId ? { parent: rootId } : {}) },
        });
    };

    const doExport = async (rootId: string | null, title: string) => {
        try {
            await exportTree(id, rootId, title);
        } catch (e) {
            Alert.alert('Could not export', String(e));
        }
    };

    // Header menu: reads or exports the whole project, or just this folder when inside one
    const openHeaderMenu = () => {
        Alert.alert(headerTitle, undefined, [
            { text: 'Read', onPress: () => openRead(parentId, headerTitle) },
            { text: 'Export as Markdown', onPress: () => doExport(parentId, headerTitle) },
            { text: 'Cancel', style: 'cancel' },
        ]);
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
        const i = items.findIndex((x) => x.id === item.id);
        Alert.alert(item.title, undefined, [
            ...(i > 0 ? [{ text: 'Move up', onPress: () => shift(item, -1) }] : []),
            ...(i < items.length - 1 ? [{ text: 'Move down', onPress: () => shift(item, 1) }] : []),
            { text: 'Move to...', onPress: () => startMove(item) },
            { text: 'Rename', onPress: () => rename(item) },
            ...(item.type === 'folder'
                ? [
                      { text: 'Read', onPress: () => openRead(item.id, item.title) },
                      { text: 'Export as Markdown', onPress: () => doExport(item.id, item.title) },
                  ]
                : []),
            { text: 'Delete', style: 'destructive' as const, onPress: () => confirmDelete(item) },
            { text: 'Cancel', style: 'cancel' as const },
        ]);
    };

    return (
        <>
            <Stack.Screen
                options={{
                    title: headerTitle,
                    headerRight: () => (
                        <Pressable onPress={openHeaderMenu} style={{ padding: 8 }} hitSlop={8}>
                            <Ionicons name="ellipsis-horizontal" size={22} color={theme.colors.text} />
                        </Pressable>
                    ),
                }}
            />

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
                            <Ionicons name="document-text-outline" size={18} color={theme.colors.onAccent} />
                            <Text style={styles.addButtonText}>Doc</Text>
                        </Pressable>
                        <Pressable onPress={() => add('folder')} style={styles.addButton}>
                            <Ionicons name="folder-outline" size={18} color={theme.colors.onAccent} />
                            <Text style={styles.addButtonText}>Folder</Text>
                        </Pressable>
                    </View>
                }
                ListEmptyComponent={
                    <EmptyState
                        icon={parentId ? 'folder-open-outline' : 'document-text-outline'}
                        title={parentId ? 'This folder is empty' : 'Nothing here yet'}
                        hint="Type a title above, then tap Doc or Folder."
                    />
                }
                renderItem={({ item }) =>
                    item.type === 'doc' ? (
                        <Link href={`/doc/${item.id}`} asChild>
                            <Pressable style={styles.row} onLongPress={() => openMenu(item)}>
                                <Ionicons name="document-text-outline" size={22} color={theme.colors.muted} />
                                <View style={styles.rowText}>
                                    <Text style={styles.title}>{item.title}</Text>
                                    <Text style={styles.meta}>
                                        {item.word_count.toLocaleString()} words
                                    </Text>
                                </View>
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
                            <Ionicons name="folder-outline" size={22} color={theme.colors.muted} />
                            <View style={styles.rowText}>
                                <Text style={styles.title}>{item.title}</Text>
                                <Text style={styles.meta}>
                                    {stats[item.id]?.doc_count ?? 0}{' '}
                                    {stats[item.id]?.doc_count === 1 ? 'doc' : 'docs'} ·{' '}
                                    {(stats[item.id]?.total_words ?? 0).toLocaleString()} words
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={theme.colors.muted} />
                        </Pressable>
                    )
                }
            />

            <Modal
                visible={moving !== null}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setMoving(null)}
            >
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
                            <Pressable
                                style={[styles.choice, { paddingLeft: 20 + c.depth * 20 }]}
                                onPress={() => finishMove(c.id)}
                            >
                                <Ionicons
                                    name={c.id ? 'folder-outline' : 'home-outline'}
                                    size={20}
                                    color={theme.colors.muted}
                                />
                                <Text style={styles.title}>{c.title}</Text>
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
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            borderRadius: t.radius.md,
            backgroundColor: t.colors.accent,
        },
        addButtonText: { color: t.colors.onAccent, fontSize: 16, fontWeight: '600' },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            padding: 20,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: t.colors.border,
        },
        rowText: { flex: 1 },
        choice: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 16,
            paddingRight: 20,
        },
        title: { fontSize: 18, color: t.colors.text },
        meta: { fontSize: 13, color: t.colors.muted, marginTop: 4 },
        sheet: { flex: 1, paddingTop: 20, backgroundColor: t.colors.bg },
        sheetHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingBottom: 12,
        },
        sheetTitle: { fontSize: 17, fontWeight: '600', flexShrink: 1, color: t.colors.text },
        sheetCancel: { fontSize: 17, color: t.colors.muted },
    });