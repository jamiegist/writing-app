import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { createProject, deleteProject, listProjects, renameProject, Project } from '../src/db/projects';
import { useTheme, useThemeMode } from '../src/theme/ThemeProvider';
import { Theme } from '../src/theme/theme';

export default function ProjectList() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { mode, setMode } = useThemeMode();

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

  const chooseTheme = () => {
    const label = (name: string, m: typeof mode) => (mode === m ? `${name} ✓` : name);
    Alert.alert('Appearance', undefined, [
      { text: label('Dark', 'dark'), onPress: () => setMode('dark') },
      { text: label('Light', 'light'), onPress: () => setMode('light') },
      { text: label('Match phone', 'system'), onPress: () => setMode('system') },
      { text: 'Cancel', style: 'cancel' },
    ]);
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
          Alert.alert(`Delete "${p.title}"?`, 'All its documents will be deleted too.', [
            { text: 'Cancel', style: 'cancel' },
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
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={chooseTheme} hitSlop={12}>
              <Ionicons name="contrast-outline" size={22} color={theme.colors.text} />
            </Pressable>
          ),
        }}
      />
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
              placeholderTextColor={theme.colors.muted}
              keyboardAppearance={theme.mode}
              onSubmitEditing={add}
              returnKeyType="done"
              style={styles.input}
            />
            <Pressable onPress={add} style={styles.addButton}>
              <Text style={styles.addButtonText}>Add</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No projects yet.</Text>}
        renderItem={({ item }) => (
          <Link href={`/project/${item.id}`} asChild>
            <Pressable style={styles.row} onLongPress={() => openMenu(item)}>
              <Text style={styles.title}>{item.title}</Text>
            </Pressable>
          </Link>
        )}
      />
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
      paddingHorizontal: t.spacing.md,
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
    empty: { padding: 20, color: t.colors.muted },
  });