import { StyleSheet, Text, View } from 'react-native';
import { Brand } from '@/constants/theme';
import type { RequestStatus } from '@/types/requests';

const CONFIG: Record<RequestStatus, { bg: string; fg: string; label: string }> = {
  pending: { bg: '#FBEFDA', fg: Brand.amber, label: 'PENDING' },
  approved: { bg: '#E1F1E9', fg: Brand.green, label: 'APPROVED' },
  rejected: { bg: '#F6E1DA', fg: Brand.rust, label: 'REJECTED' },
  cancelled: { bg: Brand.border, fg: Brand.textSecondary, label: 'CANCELLED' },
};

export function StatusChip({ status }: { status: RequestStatus }) {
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
