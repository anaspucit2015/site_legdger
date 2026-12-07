import { useGetMySiteAssignmentsQuery } from '@/api/siteAssignmentsApi';
import type { SelectOption } from '@/components/select-field';

export function useSiteOptions() {
  const { data, isLoading, isError, refetch } = useGetMySiteAssignmentsQuery();
  const options: SelectOption<string>[] = (data ?? []).map((a) => ({ value: a.site.id, label: a.site.name }));
  return { options, isLoading, isError, refetch };
}
