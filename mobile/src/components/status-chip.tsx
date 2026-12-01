import { StyleSheet, Text, View } from 'react-native';
import type { RequestStatus } from '@/types/requests';

const CONFIG: Record<RequestStatus, { bg: string; fg: string; label: string }> = {
  pending: { bg: '#FFF4D6', fg: '#8A6D00', label: 'PENDING' },
  approved: { bg: '#DEF5E5', fg: '#1D7A3C', label: 'APPROVED' },
  rejected: { bg: '#FBE2E0', fg: '#B3261E', label: 'REJECTED' },
  cancelled: { bg: '#E6E8EB', fg: '#5F6368', label: 'CANCELLED' },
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
