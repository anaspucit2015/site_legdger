import { baseApi } from './baseApi';

export type ContractorBillStatus = 'pending' | 'approved' | 'voided';

export type ContractorBill = {
  id: string;
  billNumber: number;
  contractorId: string;
  workDoneRequestId: string;
  totalAmount: string;
  status: ContractorBillStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contractor: { id: string; name: string };
  workDoneRequest: { id: string; siteId: string; site: { id: string; name: string } };
};

export const contractorBillsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getContractorBills: build.query<ContractorBill[], { contractorId?: string; siteId?: string; status?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.contractorId) qs.set('contractorId', params.contractorId);
        if (params?.siteId) qs.set('siteId', params.siteId);
        if (params?.status) qs.set('status', params.status);
        const str = qs.toString();
        return str ? `/contractor-bills?${str}` : '/contractor-bills';
      },
      providesTags: ['ContractorBillRecord'],
    }),
    getContractorBill: build.query<ContractorBill, string>({
      query: (id) => `/contractor-bills/${id}`,
      providesTags: ['ContractorBillRecord'],
    }),
    approveContractorBill: build.mutation<ContractorBill, string>({
      query: (id) => ({ url: `/contractor-bills/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['ContractorBillRecord', 'ContractorTransaction', 'Contractor'],
    }),
    voidContractorBill: build.mutation<ContractorBill, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/contractor-bills/${id}/void`, method: 'POST', body: { reason } }),
      invalidatesTags: ['ContractorBillRecord', 'ContractorTransaction', 'Contractor'],
    }),
    updateContractorBillAmount: build.mutation<ContractorBill, { id: string; totalAmount: string }>({
      query: ({ id, totalAmount }) => ({ url: `/contractor-bills/${id}`, method: 'PATCH', body: { totalAmount } }),
      invalidatesTags: ['ContractorBillRecord'],
    }),
  }),
});

export const {
  useGetContractorBillsQuery,
  useGetContractorBillQuery,
  useApproveContractorBillMutation,
  useVoidContractorBillMutation,
  useUpdateContractorBillAmountMutation,
} = contractorBillsApi;
