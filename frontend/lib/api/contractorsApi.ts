import { baseApi } from './baseApi';

export type Contractor = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  bankName: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  iban: string | null;
  branchCode: string | null;
  openingBalance: string;
  currentBalance: string;
  advanceBalance: string;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  user: { id: string; name: string; email: string; isActive: boolean };
};

export type CreateContractorBody = {
  name: string;
  email: string;
  password: string;
  siteIds: string[];
  contactPerson?: string;
  phone?: string;
  contactEmail?: string;
  address?: string;
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  iban?: string;
  branchCode?: string;
  currentBalance?: number;
};

export type UpdateContractorBody = {
  id: string;
  name?: string;
  contactPerson?: string;
  phone?: string;
  contactEmail?: string;
  address?: string;
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  iban?: string;
  branchCode?: string;
  isActive?: boolean;
  isArchived?: boolean;
};

export type ContractorTxnType = 'ADVANCE_GIVEN' | 'BILL_APPROVED' | 'ADVANCE_APPLIED' | 'CONTRACTOR_PAYMENT' | 'REVERSAL';

export type ContractorTransaction = {
  id: string;
  contractorId: string;
  type: ContractorTxnType;
  amount: string;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'JAZZCASH_EASYPAISA' | null;
  paymentRef: string | null;
  contractorBillId: string | null;
  reversesId: string | null;
  outstandingAfter: string;
  advanceAfter: string;
  notes: string | null;
  performedById: string;
  createdAt: string;
  contractorBill?: { billNumber: number } | null;
  performedBy?: { name: string };
  reverses?: { id: string; type: string } | null;
  reversedBy?: { id: string }[];
};

export type ContractorTransactionLedger = {
  data: ContractorTransaction[];
  total: number;
  page: number;
  limit: number;
  summary: {
    contractorName: string;
    outstandingBalance: number;
    advanceBalance: number;
    netPayable: number;
  };
};

export type ContractorStatement = {
  outstandingBalance: number;
  advanceBalance: number;
  netPayable: number;
  totalAdvanceGiven: number;
  totalAdvanceApplied: number;
  totalContractorPayments: number;
  totalBillsApproved: number;
  reconciliationOk: boolean;
  bills: { total: number; count: number; byStatus: { pending: number; approved: number; voided: number } };
};

export type GiveContractorAdvanceBody = { id: string; amount: number; notes?: string };
export type ApplyContractorAdvanceBody = { id: string; amount: number; notes?: string };
export type PayContractorBody = {
  id: string;
  amount: number;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'JAZZCASH_EASYPAISA';
  paymentRef?: string;
  notes?: string;
};

export const contractorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getContractors: build.query<Contractor[], { siteId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.siteId) qs.set('siteId', params.siteId);
        const str = qs.toString();
        return str ? `/contractors?${str}` : '/contractors';
      },
      providesTags: ['Contractor'],
    }),
    getContractor: build.query<Contractor, string>({
      query: (id) => `/contractors/${id}`,
      providesTags: ['Contractor'],
    }),
    createContractor: build.mutation<Contractor, CreateContractorBody>({
      query: (body) => ({ url: '/contractors', method: 'POST', body }),
      invalidatesTags: ['Contractor', 'User', 'SiteAssignment'],
    }),
    updateContractor: build.mutation<Contractor, UpdateContractorBody>({
      query: ({ id, ...body }) => ({ url: `/contractors/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Contractor'],
    }),
    giveContractorAdvance: build.mutation<{ contractor: Contractor; transaction: ContractorTransaction }, GiveContractorAdvanceBody>({
      query: ({ id, ...body }) => ({ url: `/contractors/${id}/advance`, method: 'POST', body }),
      invalidatesTags: ['Contractor', 'ContractorTransaction'],
    }),
    applyContractorAdvance: build.mutation<{ contractor: Contractor; transaction: ContractorTransaction }, ApplyContractorAdvanceBody>({
      query: ({ id, ...body }) => ({ url: `/contractors/${id}/apply-advance`, method: 'POST', body }),
      invalidatesTags: ['Contractor', 'ContractorTransaction'],
    }),
    payContractor: build.mutation<{ contractor: Contractor; transaction: ContractorTransaction }, PayContractorBody>({
      query: ({ id, ...body }) => ({ url: `/contractors/${id}/pay`, method: 'POST', body }),
      invalidatesTags: ['Contractor', 'ContractorTransaction'],
    }),
    reverseContractorTransaction: build.mutation<{ contractor: Contractor; reversalTransaction: ContractorTransaction }, { txnId: string; reason: string }>({
      query: ({ txnId, reason }) => ({ url: `/contractors/transactions/${txnId}/reverse`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Contractor', 'ContractorTransaction'],
    }),
    getContractorTransactions: build.query<ContractorTransactionLedger, { id: string; page?: number; limit?: number }>({
      query: ({ id, page, limit }) => {
        const qs = new URLSearchParams();
        if (page) qs.set('page', String(page));
        if (limit) qs.set('limit', String(limit));
        const str = qs.toString();
        return str ? `/contractors/${id}/transactions?${str}` : `/contractors/${id}/transactions`;
      },
      providesTags: ['ContractorTransaction'],
    }),
    getContractorStatement: build.query<ContractorStatement, string>({
      query: (id) => `/contractors/${id}/statement`,
      providesTags: ['ContractorTransaction'],
    }),
  }),
});

export const {
  useGetContractorsQuery,
  useGetContractorQuery,
  useCreateContractorMutation,
  useUpdateContractorMutation,
  useGiveContractorAdvanceMutation,
  useApplyContractorAdvanceMutation,
  usePayContractorMutation,
  useReverseContractorTransactionMutation,
  useGetContractorTransactionsQuery,
  useGetContractorStatementQuery,
} = contractorsApi;
