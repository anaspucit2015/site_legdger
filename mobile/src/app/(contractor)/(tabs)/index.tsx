import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/button';
import { OfflineBanner } from '@/components/offline-banner';
import { QueuedRequestCard } from '@/components/queued-request-card';
import { Brand } from '@/constants/theme';
import { useListMyWorkDoneRequestsQuery, type CreateWorkDoneRequestBody } from '@/api/workDoneRequestsApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectOfflineQueueByType, retryItem, removeItem } from '@/store/offlineQueueSlice';
import type { RequestStatus } from '@/types/requests';

const STATUS_FILTERS: { value: RequestStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function ContractorWorkDoneScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'all'>('all');
  const { data, isLoading, isFetching, refetch } = useListMyWorkDoneRequestsQuery();
  const queued = useAppSelector(selectOfflineQueueByType('work-done'));

  const rows = useMemo(() => {
    const all = [...(data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return statusFilter === 'all' ? all : all.filter((r) => r.status === statusFilter);
  }, [data, statusFilter]);

  return (
    <View style={styles.container}>
      <OfflineBanner />
      <View style={styles.header}>
        <Button title="+ New Work Done Request" onPress={() => router.push('/request/work-done/new')} />
      </View>

      {queued.length > 0 && (
        <View style={styles.queuedSection}>
          {queued.map((item) => (
            <QueuedRequestCard
              key={item.id}
              title={(item.payload as CreateWorkDoneRequestBody).description}
              item={item}
              onRetry={() => dispatch(retryItem(item.id))}
              onDelete={() => dispatch(removeItem(item.id))}
            />
          ))}
        </View>
      )}

      <View style={styles.filters}>
        {STATUS_FILTERS.map((f) => (
          <Pressable
            key={f.value}
            style={[styles.filterChip, statusFilter === f.value && styles.filterChipActive]}
            onPress={() => setStatusFilter(f.value)}
          >
            <Text style={[styles.filterText, statusFilter === f.value && styles.filterTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => { refetch(); }} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={<Text style={styles.empty}>No Work Done requests yet.</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/request/work-done/${item.id}`)}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.description}
                </Text>
                <StatusChip status={item.status} />
              </View>
              <Text style={styles.cardSite}>{item.site.name}</Text>
              {item.rejectionReason && <Text style={styles.rejection}>Rejected: {item.rejectionReason}</Text>}
              {item.changes.length > 0 && (
                <Text style={styles.modified}>Supervisor changed {item.changes.map((c) => c.field).join(', ')}</Text>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.paper },
  header: { paddingHorizontal: 16, paddingTop: 16 },
  queuedSection: { paddingHorizontal: 16, paddingTop: 12 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4, flexWrap: 'wrap' },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: Brand.white, borderWidth: 1, borderColor: Brand.border },
  filterChipActive: { backgroundColor: Brand.navy, borderColor: Brand.navy },
  filterText: { fontSize: 13, fontWeight: '600', color: Brand.textSecondary },
  filterTextActive: { color: Brand.white },
  list: { padding: 16, paddingTop: 12 },
  empty: { textAlign: 'center', marginTop: 40, color: Brand.textMuted },
  card: { backgroundColor: Brand.white, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Brand.border, gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Brand.textPrimary },
  cardSite: { fontSize: 13, color: Brand.textMuted },
  rejection: { fontSize: 13, color: Brand.rust },
  modified: { fontSize: 12, color: Brand.amber },
});
