import { baseApi } from './baseApi';
import type { GoodsReceipt, LineItem } from '@/types/requests';

export interface CreateGoodsReceiptBody {
  siteId: string;
  demandRequestId?: string;
  lineItems: LineItem[];
  photoUrls?: string[];
  notes?: string;
}

export type UpdateGoodsReceiptBody = Partial<Omit<CreateGoodsReceiptBody, 'siteId'>>;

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

export const goodsReceiptsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMyGoodsReceipts: build.query<GoodsReceipt[], void>({
      query: () => '/goods-receipts',
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'GoodsReceipt' as const, id: r.id })), { type: 'GoodsReceipt', id: 'LIST' }]
          : [{ type: 'GoodsReceipt', id: 'LIST' }],
    }),
    // Used by supervisor/accountant/admin review screens — the backend
    // auto-scopes a site_supervisor caller to their assigned sites when no
    // siteId is given.
    listGoodsReceiptsForReview: build.query<GoodsReceipt[], ReviewListFilters | void>({
      query: (filters) => `/goods-receipts${toQueryString(filters ?? undefined)}`,
      providesTags: (result) =>
        result
          ? [...result.map((r) => ({ type: 'GoodsReceipt' as const, id: r.id })), { type: 'GoodsReceipt', id: 'LIST' }]
          : [{ type: 'GoodsReceipt', id: 'LIST' }],
    }),
    getGoodsReceipt: build.query<GoodsReceipt, string>({
      query: (id) => `/goods-receipts/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'GoodsReceipt', id }],
    }),
    createGoodsReceipt: build.mutation<GoodsReceipt, CreateGoodsReceiptBody>({
      query: (body) => ({ url: '/goods-receipts', method: 'POST', body }),
      invalidatesTags: [{ type: 'GoodsReceipt', id: 'LIST' }],
    }),
    updateGoodsReceipt: build.mutation<GoodsReceipt, { id: string; body: UpdateGoodsReceiptBody }>({
      query: ({ id, body }) => ({ url: `/goods-receipts/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'GoodsReceipt', id }, { type: 'GoodsReceipt', id: 'LIST' }],
    }),
    cancelGoodsReceipt: build.mutation<GoodsReceipt, string>({
      query: (id) => ({ url: `/goods-receipts/${id}/cancel`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'GoodsReceipt', id }, { type: 'GoodsReceipt', id: 'LIST' }],
    }),
    resubmitGoodsReceipt: build.mutation<GoodsReceipt, { id: string; body: UpdateGoodsReceiptBody }>({
      query: ({ id, body }) => ({ url: `/goods-receipts/${id}/resubmit`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'GoodsReceipt', id }, { type: 'GoodsReceipt', id: 'LIST' }],
    }),
    approveGoodsReceipt: build.mutation<GoodsReceipt, string>({
      query: (id) => ({ url: `/goods-receipts/${id}/approve`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'GoodsReceipt', id }, { type: 'GoodsReceipt', id: 'LIST' }],
    }),
    rejectGoodsReceipt: build.mutation<GoodsReceipt, { id: string; rejectionReason: string }>({
      query: ({ id, rejectionReason }) => ({ url: `/goods-receipts/${id}/reject`, method: 'POST', body: { rejectionReason } }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'GoodsReceipt', id }, { type: 'GoodsReceipt', id: 'LIST' }],
    }),
  }),
});

export const {
  useListMyGoodsReceiptsQuery,
  useListGoodsReceiptsForReviewQuery,
  useGetGoodsReceiptQuery,
  useCreateGoodsReceiptMutation,
  useUpdateGoodsReceiptMutation,
  useCancelGoodsReceiptMutation,
  useResubmitGoodsReceiptMutation,
  useApproveGoodsReceiptMutation,
  useRejectGoodsReceiptMutation,
} = goodsReceiptsApi;
