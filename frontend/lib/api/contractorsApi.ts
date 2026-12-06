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
  }),
});

export const {
  useGetContractorsQuery,
  useGetContractorQuery,
  useCreateContractorMutation,
  useUpdateContractorMutation,
} = contractorsApi;
