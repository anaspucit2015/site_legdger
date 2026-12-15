import { baseApi } from './baseApi';
import { RequestStatus, SiteRef, UserRef } from './workDoneRequestsApi';
import { LineItemRow } from './demandRequestsApi';

export type GoodsReceipt = {
  id: string;
  siteId: string;
  createdById: string;
  demandRequestId: string | null;
  photoUrls: string[];
  notes: string | null;
  status: RequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  demandRequest: { id: string; status: RequestStatus } | null;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  lineItems: LineItemRow[];
};

export const goodsReceiptsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getGoodsReceipts: build.query<GoodsReceipt[], { siteId?: string; status?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.siteId) qs.set('siteId', params.siteId);
        if (params?.status) qs.set('status', params.status);
        const str = qs.toString();
        return str ? `/goods-receipts?${str}` : '/goods-receipts';
      },
      providesTags: ['GoodsReceipt'],
    }),
    approveGoodsReceipt: build.mutation<GoodsReceipt, string>({
      query: (id) => ({ url: `/goods-receipts/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['GoodsReceipt'],
    }),
    rejectGoodsReceipt: build.mutation<GoodsReceipt, { id: string; rejectionReason: string }>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/${id}/reject`, method: 'POST', body }),
      invalidatesTags: ['GoodsReceipt'],
    }),
  }),
});

export const {
  useGetGoodsReceiptsQuery,
  useApproveGoodsReceiptMutation,
  useRejectGoodsReceiptMutation,
} = goodsReceiptsApi;
