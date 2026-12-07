import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusChip } from '@/components/status-chip';
import { Brand } from '@/constants/theme';
import { useListMyWorkDoneRequestsQuery } from '@/api/workDoneRequestsApi';
import { useListMyDemandRequestsQuery } from '@/api/demandRequestsApi';
import { useListMyGoodsReceiptsQuery } from '@/api/goodsReceiptsApi';
import type { RequestStatus } from '@/types/requests';

type RequestType = 'work-done' | 'demand' | 'grn';

interface Row {
  type: RequestType;
  id: string;
  title: string;
  siteName: string;
  status: RequestStatus;
  rejectionReason: string | null;
  modifiedNote: string | null;
  createdAt: string;
}

const TYPE_FILTERS: { value: RequestType | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'work-done', label: 'Work Done' },
  { value: 'demand', label: 'Demand' },
  { value: 'grn', label: 'GRN' },
];

export default function MyRequestsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<RequestType | 'all'>('all');

  const workDone = useListMyWorkDoneRequestsQuery();
  const demand = useListMyDemandRequestsQuery();
  const grn = useListMyGoodsReceiptsQuery();

  const isLoading = workDone.isLoading || demand.isLoading || grn.isLoading;
  const isRefreshing = workDone.isFetching || demand.isFetching || grn.isFetching;

  const rows: Row[] = useMemo(() => {
    const workDoneRows: Row[] = (workDone.data ?? []).map((r) => ({
      type: 'work-done',
      id: r.id,
      title: r.description,
      siteName: r.site.name,
      status: r.status,
      rejectionReason: r.rejectionReason,
      modifiedNote: r.changes.length > 0 ? `Supervisor changed ${r.changes.map((c) => c.field).join(', ')}` : null,
      createdAt: r.createdAt,
    }));
    const demandRows: Row[] = (demand.data ?? []).map((r) => ({
      type: 'demand',
      id: r.id,
      title: `Demand · ${r.lineItems.map((li) => li.item).join(', ') || 'No items'}`,
      siteName: r.site.name,
      status: r.status,
      rejectionReason: r.rejectionReason,
      modifiedNote: null,
      createdAt: r.createdAt,
    }));
    const grnRows: Row[] = (grn.data ?? []).map((r) => ({
      type: 'grn',
      id: r.id,
      title: `GRN · ${r.lineItems.map((li) => li.item).join(', ') || 'No items'}`,
      siteName: r.site.name,
      status: r.status,
      rejectionReason: r.rejectionReason,
      modifiedNote: null,
      createdAt: r.createdAt,
    }));

    const all = [...workDoneRows, ...demandRows, ...grnRows].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return filter === 'all' ? all : all.filter((r) => r.type === filter);
  }, [workDone.data, demand.data, grn.data, filter]);

  function refresh() {
    workDone.refetch();
    demand.refetch();
    grn.refetch();
  }

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        {TYPE_FILTERS.map((f) => (
          <Pressable
            key={f.value}
            style={[styles.filterChip, filter === f.value && styles.filterChipActive]}
            onPress={() => setFilter(f.value)}
          >
            <Text style={[styles.filterText, filter === f.value && styles.filterTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => `${row.type}-${row.id}`}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={<Text style={styles.empty}>No requests yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/request/${item.type}/${item.id}`)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <StatusChip status={item.status} />
              </View>
              <Text style={styles.cardSite}>{item.siteName}</Text>
              {item.rejectionReason && <Text style={styles.rejection}>Rejected: {item.rejectionReason}</Text>}
              {item.modifiedNote && <Text style={styles.modified}>{item.modifiedNote}</Text>}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.paper },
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
