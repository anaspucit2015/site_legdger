import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusChip } from '@/components/status-chip';
import { SelectField } from '@/components/select-field';
import { Brand } from '@/constants/theme';
import { useSiteOptions } from '@/hooks/use-site-options';
import { useListWorkDoneRequestsForReviewQuery } from '@/api/workDoneRequestsApi';
import type { RequestStatus } from '@/types/requests';

const STATUS_FILTERS: { value: RequestStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const ALL_SITES = 'all';

export default function SupervisorWorkDoneScreen() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'all'>('pending');
  const [siteId, setSiteId] = useState<string>(ALL_SITES);
  const { options: siteOptions } = useSiteOptions();

  const { data, isLoading, isFetching, refetch } = useListWorkDoneRequestsForReviewQuery({
    siteId: siteId === ALL_SITES ? undefined : siteId,
    status: statusFilter === 'all' ? undefined : statusFilter,
  });

  const rows = useMemo(
    () => [...(data ?? [])].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [data],
  );

  return (
    <View style={styles.container}>
      <View style={styles.siteFilterWrap}>
        <SelectField
          label="Site"
          placeholder="All my sites"
          value={siteId}
          options={[{ value: ALL_SITES, label: 'All my sites' }, ...siteOptions]}
          onSelect={setSiteId}
        />
      </View>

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
          ListEmptyComponent={<Text style={styles.empty}>No Work Done requests.</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/review/work-done/${item.id}`)}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.description}
                </Text>
                <StatusChip status={item.status} />
              </View>
              <Text style={styles.cardSite}>{item.site.name}</Text>
              <Text style={styles.cardSubtitle}>
                {item.createdBy.role === 'site_supervisor' ? `${item.contractor.name} · submitted on their behalf` : item.contractor.name}
              </Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.paper },
  siteFilterWrap: { paddingHorizontal: 16, paddingTop: 16 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, flexWrap: 'wrap' },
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
  cardSubtitle: { fontSize: 12, color: Brand.textSecondary },
});
