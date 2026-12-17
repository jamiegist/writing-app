import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { createItem, listItems, ItemSummary, ItemType } from '../../src/db/items';
import { getProject } from '../../src/db/projects';

export default function Binder() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [projectTitle, setProjectTitle] = useState('Binder');
    const [items, setItems] = useState<ItemSummary[]>([]);
    const [newTitle, setNewTitle] = useState('');

    const load = useCallback(async () => {
        const project = await getProject(id);
        if (project) setProjectTitle(project.title);
        setItems(await listItems(id, null));
    }, [id]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const add = async (type: ItemType) => {
        const title = newTitle.trim();
        if (!title) return;
        await createItem(id, null, type, title);
        setNewTitle('');
        load();
    };


    return (
        <>
            <Stack.Screen options={{ title: projectTitle }} />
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
                        <Pressable style={styles.row}>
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
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#999',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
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