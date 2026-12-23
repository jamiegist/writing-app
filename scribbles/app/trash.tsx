import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
    emptyTrash,
    listTrash,
    purgeItem,
    purgeProject,
    restoreItem,
    restoreProject,
    TrashEntry,
} from '@/src/db/trash';
import { EmptyState } from '@/src/components/EmptyState';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Theme } from '@/src/theme/theme';

const ICONS = {
    project: 'book-outline',
    folder: 'folder-outline',
    doc: 'document-text-outline',
} as const;

export default function Trash() {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const [entries, setEntries] = useState<TrashEntry[]>([]);

    const load = useCallback(async () => {
        const result = await listTrash();
        setEntries(result);
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const restore = async (e: TrashEntry) => {
        try {
            if (e.kind === 'project') await restoreProject(e.id);
            else await restoreItem(e.id);
        } catch (err) {
            Alert.alert('Could not restore', String(err));
        }
        load();
    };

    const purge = (e: TrashEntry) => {
        Alert.alert(`Delete "${e.title}" forever?`, 'This can’t be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete forever',
                style: 'destructive',
                onPress: async () => {
                    if (e.kind === 'project') await purgeProject(e.id);
                    else await purgeItem(e.id);
                    load();
                },
            },
        ]);
    };

    const openMenu = (e: TrashEntry) => {
        Alert.alert(e.title, undefined, [
            { text: 'Restore', onPress: () => restore(e) },
            { text: 'Delete forever', style: 'destructive', onPress: () => purge(e) },
            { text: 'Cancel', style: 'cancel' },
        ]);
    };

    const confirmEmpty = () => {
        Alert.alert('Empty trash?', 'Everything in it will be deleted forever.', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Empty',
                style: 'destructive',
                onPress: async () => {
                    await emptyTrash();
                    load();
                },
            },
        ]);
    };

    return (
        <>
            <Stack.Screen
                options={{
                    title: 'Trash',
                    headerRight: () =>
                        entries.length > 0 ? (
                            <Pressable onPress={confirmEmpty} hitSlop={12}>
                                <Text style={styles.headerAction}>Empty</Text>
                            </Pressable>
                        ) : null,
                }}
            />
            <FlatList
                style={styles.list}
                contentInsetAdjustmentBehavior="automatic"
                data={entries}
                keyExtractor={(e) => `${e.kind}-${e.id}`}
                ListEmptyComponent={
                    <EmptyState
                        icon="trash-outline"
                        title="Trash is empty"
                        hint="Deleted projects, folders, and docs show up here so you can restore them."
                    />
                }
                renderItem={({ item }) => (
                    <Pressable style={styles.row} onPress={() => openMenu(item)}>
                        <Ionicons name={ICONS[item.type]} size={22} color={theme.colors.muted} />
                        <View style={styles.rowText}>
                            <Text style={styles.title}>{item.title}</Text>
                            <Text style={styles.meta}>
                                {item.project_title ? `${item.project_title} · ` : 'Project · '}
                                deleted {new Date(item.deleted_at).toLocaleDateString()}
                            </Text>
                        </View>
                        <Ionicons name="ellipsis-horizontal" size={18} color={theme.colors.muted} />
                    </Pressable>
                )}
            />
        </>
    );
}

const createStyles = (t: Theme) =>
    StyleSheet.create({
        list: { flex: 1, backgroundColor: t.colors.bg },
        headerAction: { fontSize: 17, color: t.colors.text },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            padding: 20,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: t.colors.border,
        },
        rowText: { flex: 1 },
        title: { fontSize: 18, color: t.colors.text },
        meta: { fontSize: 13, color: t.colors.muted, marginTop: 4 },
    });