import { FlatList, Pressable, Text, StyleSheet } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";

const DOCS = [
    {id: '10', title: 'Chapter 1'},
    {id: '11', title: 'Chapter 2'},
];

export default function Binder() {
    const { id } = useLocalSearchParams<{ id: string }>();
    return (
        <FlatList
            data={DOCS}
            keyExtractor={(d) => d.id}
            renderItem={({ item }) => (
                <Link href={`/doc/${item.id}`} asChild>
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