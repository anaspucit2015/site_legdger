import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Brand } from '@/constants/theme';
import { QueuedChip } from '@/components/queued-chip';
import type { QueuedRequest } from '@/store/offlineQueueSlice';

export function QueuedRequestCard({
  title,
  item,
  onRetry,
  onDelete,
}: {
  title: string;
  item: QueuedRequest;
  onRetry: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>{title}</Text>
        <QueuedChip status={item.status} />
      </View>
      {item.status === 'failed' && item.error && <Text style={styles.error}>{item.error}</Text>}
      {item.status === 'failed' && (
        <View style={styles.actions}>
          <Pressable style={styles.actionBtn} onPress={onRetry}>
            <Text style={styles.actionText}>Retry</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={onDelete}>
            <Text style={[styles.actionText, { color: Brand.rust }]}>Delete</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.amber,
    gap: 6,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Brand.textPrimary },
  error: { fontSize: 13, color: Brand.rust },
  actions: { flexDirection: 'row', gap: 16, marginTop: 2 },
  actionBtn: { paddingVertical: 4 },
  actionText: { fontSize: 13, fontWeight: '700', color: Brand.navy },
});
