import { StyleSheet, Text, View } from 'react-native';
import { Brand } from '@/constants/theme';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useAppSelector } from '@/store/hooks';
import { selectOfflineQueue } from '@/store/offlineQueueSlice';

export function OfflineBanner() {
  const { isOffline } = useNetworkStatus();
  const queue = useAppSelector(selectOfflineQueue);

  if (!isOffline || queue.length === 0) return null;

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>
        You’re offline — {queue.length} request{queue.length === 1 ? '' : 's'} queued
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: Brand.navy,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  text: { color: Brand.white, fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
