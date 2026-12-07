import { baseApi } from './baseApi';
import type { DemandRequest, LineItem } from '@/types/requests';

export interface CreateDemandRequestBody {
  siteId: string;
  vendorId?: string;
  lineItems: LineItem[];
  notes?: string;
}

export type UpdateDemandRequestBody = Partial<Omit<CreateDemandRequestBody, 'siteId'>>;

export interface ReviewListFilters {
  siteId?: string;
  status?: string;
}

function toQueryString(filters?: ReviewListFilters): string {
  const parts: string[] = [];
  if (filters?.siteId) parts.push(`siteId=${filters.siteId}`);
  if (filters?.status) parts.push(`status=${filters.status}`);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

export const demandRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMyDemandRequests: build.query<DemandRequest[], void>({
      query: () => '/demand-requests',
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'DemandRequest' as const, id: r.id })), { type: 'DemandRequest', id: 'LIST' }]
          : [{ type: 'DemandRequest', id: 'LIST' }],
    }),
    // Used by supervisor/accountant/admin review screens — the backend
    // auto-scopes a site_supervisor caller to their assigned sites when no
    // siteId is given.
    listDemandRequestsForReview: build.query<DemandRequest[], ReviewListFilters | void>({
      query: (filters) => `/demand-requests${toQueryString(filters ?? undefined)}`,
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'DemandRequest' as const, id: r.id })), { type: 'DemandRequest', id: 'LIST' }]
          : [{ type: 'DemandRequest', id: 'LIST' }],
    }),
    getDemandRequest: build.query<DemandRequest, string>({
      query: (id) => `/demand-requests/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'DemandRequest', id }],
    }),
    // Approved Demand Requests for a site — used by the GRN form's optional
    // "link to an approved Demand" picker.
    listApprovedDemandRequestsForSite: build.query<DemandRequest[], string>({
      query: (siteId) => `/demand-requests?siteId=${siteId}&status=approved`,
      providesTags: [{ type: 'DemandRequest', id: 'LIST' }],
    }),
    createDemandRequest: build.mutation<DemandRequest, CreateDemandRequestBody>({
      query: (body) => ({ url: '/demand-requests', method: 'POST', body }),
      invalidatesTags: [{ type: 'DemandRequest', id: 'LIST' }],
    }),
    updateDemandRequest: build.mutation<DemandRequest, { id: string; body: UpdateDemandRequestBody }>({
      query: ({ id, body }) => ({ url: `/demand-requests/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'DemandRequest', id }, { type: 'DemandRequest', id: 'LIST' }],
    }),
    cancelDemandRequest: build.mutation<DemandRequest, string>({
      query: (id) => ({ url: `/demand-requests/${id}/cancel`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'DemandRequest', id }, { type: 'DemandRequest', id: 'LIST' }],
    }),
    resubmitDemandRequest: build.mutation<DemandRequest, { id: string; body: UpdateDemandRequestBody }>({
      query: ({ id, body }) => ({ url: `/demand-requests/${id}/resubmit`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'DemandRequest', id }, { type: 'DemandRequest', id: 'LIST' }],
    }),
    approveDemandRequest: build.mutation<DemandRequest, string>({
      query: (id) => ({ url: `/demand-requests/${id}/approve`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'DemandRequest', id }, { type: 'DemandRequest', id: 'LIST' }],
    }),
    rejectDemandRequest: build.mutation<DemandRequest, { id: string; rejectionReason: string }>({
      query: ({ id, rejectionReason }) => ({ url: `/demand-requests/${id}/reject`, method: 'POST', body: { rejectionReason } }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'DemandRequest', id }, { type: 'DemandRequest', id: 'LIST' }],
    }),
  }),
});

export const {
  useListMyDemandRequestsQuery,
  useListDemandRequestsForReviewQuery,
  useGetDemandRequestQuery,
  useListApprovedDemandRequestsForSiteQuery,
  useCreateDemandRequestMutation,
  useUpdateDemandRequestMutation,
  useCancelDemandRequestMutation,
  useResubmitDemandRequestMutation,
  useApproveDemandRequestMutation,
  useRejectDemandRequestMutation,
} = demandRequestsApi;
