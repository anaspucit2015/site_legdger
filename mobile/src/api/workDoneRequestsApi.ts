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

export const workDoneRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMyWorkDoneRequests: build.query<WorkDoneRequest[], void>({
      query: () => '/work-done-requests',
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
  }),
});

export const {
  useListMyWorkDoneRequestsQuery,
  useGetWorkDoneRequestQuery,
  useCreateWorkDoneRequestMutation,
  useUpdateWorkDoneRequestMutation,
  useCancelWorkDoneRequestMutation,
  useResubmitWorkDoneRequestMutation,
} = workDoneRequestsApi;
