import { useCallback, useState } from  "react";
import { Alert, Platform, Text, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { createProject, listProjects, Project, deleteProject, renameProject } from "../src/db/projects";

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
    console.log('Add pressed, title:', JSON.stringify(title));
    if (!title) {
      Alert.alert('Type a tile first');
      return;
    }
    try {
      const id = await createProject(title);
      console.log('Created project', id);
      setNewTitle('');
      await load();
    } catch (e) {
      console.log('Add failed:', e);
      Alert.alert('Add failed', String(e));
    }
  };

  const openMenu = (p: Project) => {
    Alert.alert(p.title, undefined, [
      {
        text: 'Rename',
        onPress: () => {
          if (Platform.OS !== 'ios') {
            Alert.alert('Rename is not available on Android yet');
            return;
          }
          Alert.prompt(
            'Rename project',
            undefined,
            async (text) => {
              const t = text?.trim();
              if (!t) return;
              await renameProject(p.id, t);
              load();
            },
            'plain-text',
            p.title
          );
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Delete "${p.title}"?`, 'All its contents will be deleted too.', [
            { text: 'Cancel', style: 'cancel'},
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                await deleteProject(p.id);
                load();
              },
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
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
            placeholderTextColor="#888"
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
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#222',
  },
  addButtonText: { color: '#fff', fontSize: 16 },
  row: { padding: 20 },
  title: { fontSize: 18 },
  empty: { padding: 20, color: '#888'},
});