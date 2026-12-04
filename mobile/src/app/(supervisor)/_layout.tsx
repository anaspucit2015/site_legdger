import { Stack } from 'expo-router';

export default function SupervisorLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="review/[type]/[id]" options={{ headerShown: true, title: 'Review Request' }} />
    </Stack>
  );
}
