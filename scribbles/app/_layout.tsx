import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Projects'}} />
      <Stack.Screen name="project/[id]" options={{ title: 'Binder'}} />
      <Stack.Screen name="doc/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}
