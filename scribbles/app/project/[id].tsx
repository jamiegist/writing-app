import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createItem, getItem, listItems, ItemSummary, ItemType } from '../../src/db/items';
import { getProject } from '../../src/db/projects';

export default function Binder() {
    const { id, parent } = useLocalSearchParams<{ id: string; parent?: string }>();
    const router = useRouter();
    const parentId = parent ?? null; // null = top level of the project

    const [headerTitle, setHeaderTitle] = useState('Binder');
    const [items, setItems] = useState<ItemSummary[]>([]);
    const [newTitle, setNewTitle] = useState('');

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
                            onSubmitEditing={() => add('doc')}
                            returnKeyType="done"
                            style={styles.input}
                        />
                        <Pressable onPress={() => add('doc')} style={styles.addButton}>
                            <Text style={styles.addButtonText}>Doc</Text>
                        </Pressable>
                        <Pressable onPress={() => add('folder')} style={styles.addButton}>
                            <Text style={styles.addButtonText}>Folder</Text>
                        </Pressable>
                    </View>
                }
                ListEmptyComponent={<Text style={styles.empty}>Nothing here yet.</Text>} renderItem={({ item }) =>
                    item.type === 'doc' ? (
                        <Link href={`/doc/${item.id}`} asChild>
                            <Pressable style={styles.row}>
                                <Text style={styles.title}>{item.title}</Text>
                                <Text style={styles.meta}>{item.word_count} words</Text>
                            </Pressable>
                        </Link>
                    ) : (
                        // Folders don't open yet; drilling in comes next
                        <Pressable
                            style={styles.row}
                            onPress={() =>
                                router.push({
                                    pathname: '/project/[id]',
                                    params: { id, parent: item.id },
                                })
                            }
                        >
                            <Text style={styles.title}>📁 {item.title}</Text>
                        </Pressable>
                    )
                }
            />
        </>
    );
}

const styles = StyleSheet.create({
    list: { flex: 1 },
    addRow: { flexDirection: 'row', padding: 16, gap: 8 },
    input: {
        flex: 1,
        minWidth: 120,
        height: 44,
        borderWidth: 1,
        borderColor: '#888',
        borderRadius: 8,
        paddingHorizontal: 12,
        fontSize: 16,
        color: '#111',
        backgroundColor: '#fff',
    },
    addButton: {
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: '#222',
    },
    addButtonText: { color: '#fff', fontSize: 16 },
    row: { padding: 20 },
    title: { fontSize: 18 },
    meta: { fontSize: 13, color: '#888', marginTop: 4},
    empty: { padding: 20, color: '#888' },
});