import { baseApi } from './baseApi';
import { RequestStatus, SiteRef, UserRef } from './workDoneRequestsApi';

export type VendorRef = { id: string; name: string };
export type LineItemRow = { id: string; item: string; quantity: string; unit: string };

export type DemandRequest = {
  id: string;
  siteId: string;
  createdById: string;
  vendorId: string | null;
  notes: string | null;
  status: RequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  vendor: VendorRef | null;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  lineItems: LineItemRow[];
};

export const demandRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDemandRequests: build.query<DemandRequest[], { siteId?: string; status?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.siteId) qs.set('siteId', params.siteId);
        if (params?.status) qs.set('status', params.status);
        const str = qs.toString();
        return str ? `/demand-requests?${str}` : '/demand-requests';
      },
      providesTags: ['DemandRequest'],
    }),
    approveDemandRequest: build.mutation<DemandRequest, string>({
      query: (id) => ({ url: `/demand-requests/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['DemandRequest'],
    }),
    rejectDemandRequest: build.mutation<DemandRequest, { id: string; rejectionReason: string }>({
      query: ({ id, ...body }) => ({ url: `/demand-requests/${id}/reject`, method: 'POST', body }),
      invalidatesTags: ['DemandRequest'],
    }),
  }),
});

export const {
  useGetDemandRequestsQuery,
  useApproveDemandRequestMutation,
  useRejectDemandRequestMutation,
} = demandRequestsApi;
