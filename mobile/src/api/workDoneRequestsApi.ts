import { baseApi } from './baseApi';
import type { WorkDoneRequest } from '@/types/requests';

export interface CreateWorkDoneRequestBody {
  siteId: string;
  description: string;
  quantity: string;
  unit: string;
  rate: string;
  amount: string;
  photoUrls?: string[];
}

export type UpdateWorkDoneRequestBody = Partial<Omit<CreateWorkDoneRequestBody, 'siteId'>>;

export interface ModifyApproveWorkDoneRequestBody {
  approvedQuantity?: string;
  approvedRate?: string;
  approvedAmount?: string;
  inspectionNotes?: string;
  inspectionPhotoUrls?: string[];
}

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

export const workDoneRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMyWorkDoneRequests: build.query<WorkDoneRequest[], void>({
      query: () => '/work-done-requests',
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'WorkDoneRequest' as const, id: r.id })), { type: 'WorkDoneRequest', id: 'LIST' }]
          : [{ type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    // Used by supervisor/accountant/admin review screens — the backend
    // auto-scopes a site_supervisor caller to their assigned sites when no
    // siteId is given.
    listWorkDoneRequestsForReview: build.query<WorkDoneRequest[], ReviewListFilters | void>({
      query: (filters) => `/work-done-requests${toQueryString(filters ?? undefined)}`,
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'WorkDoneRequest' as const, id: r.id })), { type: 'WorkDoneRequest', id: 'LIST' }]
          : [{ type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    getWorkDoneRequest: build.query<WorkDoneRequest, string>({
      query: (id) => `/work-done-requests/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'WorkDoneRequest', id }],
    }),
    createWorkDoneRequest: build.mutation<WorkDoneRequest, CreateWorkDoneRequestBody>({
      query: (body) => ({ url: '/work-done-requests', method: 'POST', body }),
      invalidatesTags: [{ type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    updateWorkDoneRequest: build.mutation<WorkDoneRequest, { id: string; body: UpdateWorkDoneRequestBody }>({
      query: ({ id, body }) => ({ url: `/work-done-requests/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    cancelWorkDoneRequest: build.mutation<WorkDoneRequest, string>({
      query: (id) => ({ url: `/work-done-requests/${id}/cancel`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    resubmitWorkDoneRequest: build.mutation<WorkDoneRequest, { id: string; body: UpdateWorkDoneRequestBody }>({
      query: ({ id, body }) => ({ url: `/work-done-requests/${id}/resubmit`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    approveWorkDoneRequest: build.mutation<WorkDoneRequest, string>({
      query: (id) => ({ url: `/work-done-requests/${id}/approve`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    modifyAndApproveWorkDoneRequest: build.mutation<WorkDoneRequest, { id: string; body: ModifyApproveWorkDoneRequestBody }>({
      query: ({ id, body }) => ({ url: `/work-done-requests/${id}/modify-approve`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
    rejectWorkDoneRequest: build.mutation<WorkDoneRequest, { id: string; rejectionReason: string }>({
      query: ({ id, rejectionReason }) => ({ url: `/work-done-requests/${id}/reject`, method: 'POST', body: { rejectionReason } }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'WorkDoneRequest', id }, { type: 'WorkDoneRequest', id: 'LIST' }],
    }),
  }),
});

export const {
  useListMyWorkDoneRequestsQuery,
  useListWorkDoneRequestsForReviewQuery,
  useGetWorkDoneRequestQuery,
  useCreateWorkDoneRequestMutation,
  useUpdateWorkDoneRequestMutation,
  useCancelWorkDoneRequestMutation,
  useResubmitWorkDoneRequestMutation,
  useApproveWorkDoneRequestMutation,
  useModifyAndApproveWorkDoneRequestMutation,
  useRejectWorkDoneRequestMutation,
} = workDoneRequestsApi;
