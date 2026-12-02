import { Text, FlatList, Pressable, StyleSheet } from "react-native";
import { Link } from "expo-router";

const PROJECTS = [
  { id: '1', title: 'My Novel' },
  { id: '2', title: 'Short Stories' },
];

export default function ProjectList() {
  return (
    <FlatList
      data={PROJECTS}
      keyExtractor={(p) => p.id}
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
  row: { padding: 20 },
  title: { fontSize: 18 },
});