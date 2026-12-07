import { useCallback, useState } from  "react";
import { Text, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { createProject, listProjects, Project } from "../src/db/projects";

export default function ProjectList() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newTitle, setNewTitle] = useState('');

  const load = useCallback(async () => {
    setProjects(await listProjects());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const add = async () => {
    const title = newTitle.trim();
    if (!title) return;
    await createProject(title);
    setNewTitle('');
    load();
  };

  return (
    <FlatList
      style={styles.list}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      data={projects}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={
        <View style={styles.addRow}>
          <TextInput
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="New project title"
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Pressable onPress={add} style={styles.addButton}>
            <Text style={styles.addButtonText}>Add</Text>
          </Pressable>
        </View>
      }

      ListEmptyComponent={<Text style={styles.empty}>No projects yet.</Text>}
      renderItem={({ item }) => (
        <Link href={`/project/${item.id}`} asChild>
          <Pressable style={styles.row}>
            <Text style={styles.title}>{item.title}</Text>
          </Pressable>
        </Link>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  container: { flex: 1 },
  addRow: { flexDirection: 'row', padding: 16, gap: 12 },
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
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#222',
  },
  addButtonText: { color: '#fff', fontSize: 16 },
  row: { padding: 20 },
  title: { fontSize: 18 },
  empty: { padding: 20, color: '#888'},
});