import { Stack } from 'expo-router';
import { useOfflineSync } from '@/hooks/use-offline-sync';

export default function ContractorLayout() {
  useOfflineSync();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="request/[type]/[id]" options={{ headerShown: true, title: 'Request' }} />
      <Stack.Screen name="request/[type]/new" options={{ headerShown: true, title: 'New Request' }} />
    </Stack>
  );
}
