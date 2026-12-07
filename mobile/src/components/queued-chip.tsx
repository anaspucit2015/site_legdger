import { StyleSheet, Text, View } from 'react-native';
import { Brand } from '@/constants/theme';
import type { QueuedStatus } from '@/store/offlineQueueSlice';

const CONFIG: Record<QueuedStatus, { bg: string; fg: string; label: string }> = {
  queued: { bg: '#FBEFDA', fg: Brand.amber, label: 'QUEUED' },
  syncing: { bg: '#FBEFDA', fg: Brand.amber, label: 'SYNCING…' },
  failed: { bg: '#F6E1DA', fg: Brand.rust, label: 'SYNC FAILED' },
};

export function QueuedChip({ status }: { status: QueuedStatus }) {
  const c = CONFIG[status];
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{c.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  text: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
});
