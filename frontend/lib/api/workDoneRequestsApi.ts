import { baseApi } from './baseApi';

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type SiteRef = { id: string; name: string };
export type UserRef = { id: string; name: string; role: string };
export type ContractorRef = { id: string; name: string };

export type WorkDoneRequestChange = {
  id: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  changedById: string;
  changedAt: string;
};

export type WorkDoneRequest = {
  id: string;
  siteId: string;
  contractorId: string;
  createdById: string;
  description: string;
  quantity: string;
  unit: string;
  rate: string;
  amount: string;
  approvedQuantity: string | null;
  approvedRate: string | null;
  approvedAmount: string | null;
  photoUrls: string[];
  inspectionNotes: string | null;
  inspectionPhotoUrls: string[];
  status: RequestStatus;
  selfApproved: boolean;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  contractor: ContractorRef;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  changes: WorkDoneRequestChange[];
};

export type ModifyApproveWorkDoneBody = {
  id: string;
  approvedQuantity?: string;
  approvedRate?: string;
  approvedAmount?: string;
  inspectionNotes?: string;
  inspectionPhotoUrls?: string[];
};

export const workDoneRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getWorkDoneRequests: build.query<WorkDoneRequest[], { siteId?: string; status?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.siteId) qs.set('siteId', params.siteId);
        if (params?.status) qs.set('status', params.status);
        const str = qs.toString();
        return str ? `/work-done-requests?${str}` : '/work-done-requests';
      },
      providesTags: ['WorkDoneRequest'],
    }),
    approveWorkDoneRequest: build.mutation<WorkDoneRequest, string>({
      query: (id) => ({ url: `/work-done-requests/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['WorkDoneRequest'],
    }),
    modifyApproveWorkDoneRequest: build.mutation<WorkDoneRequest, ModifyApproveWorkDoneBody>({
      query: ({ id, ...body }) => ({ url: `/work-done-requests/${id}/modify-approve`, method: 'POST', body }),
      invalidatesTags: ['WorkDoneRequest'],
    }),
    rejectWorkDoneRequest: build.mutation<WorkDoneRequest, { id: string; rejectionReason: string }>({
      query: ({ id, ...body }) => ({ url: `/work-done-requests/${id}/reject`, method: 'POST', body }),
      invalidatesTags: ['WorkDoneRequest'],
    }),
  }),
});

export const {
  useGetWorkDoneRequestsQuery,
  useApproveWorkDoneRequestMutation,
  useModifyApproveWorkDoneRequestMutation,
  useRejectWorkDoneRequestMutation,
} = workDoneRequestsApi;
