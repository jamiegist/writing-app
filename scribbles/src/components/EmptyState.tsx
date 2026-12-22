import { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
    icon: ComponentProps<typeof Ionicons>['name'];
    title: string;
    hint: string;
};

export function EmptyState({ icon, title, hint }: Props) {
    const theme = useTheme();
    return (
        <View style={styles.wrap}>
            <Ionicons name={icon} size={56} color={theme.colors.border} />
            <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
            <Text style={[styles.hint, { color: theme.colors.muted }]}>{hint}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 40, gap: 10 },
    title: { fontSize: 18, fontWeight: '600' },
    hint: { fontSize: 15, textAlign: 'center', lineHeight: 22 },
});