import { baseApi } from './baseApi';

export type UserSite = {
  id: string;
  userId: string;
  siteId: string;
  createdAt: string;
  site: { id: string; name: string };
  user: { id: string; name: string; role: string };
};

export type MySiteAssignment = {
  id: string;
  userId: string;
  siteId: string;
  createdAt: string;
  site: { id: string; name: string };
};

export const siteAssignmentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSiteAssignments: build.query<UserSite[], { userId?: string; siteId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.userId) qs.set('userId', params.userId);
        if (params?.siteId) qs.set('siteId', params.siteId);
        const str = qs.toString();
        return str ? `/site-assignments?${str}` : '/site-assignments';
      },
      providesTags: ['SiteAssignment'],
    }),
    getMySiteAssignments: build.query<MySiteAssignment[], void>({
      query: () => '/site-assignments/me',
      providesTags: ['SiteAssignment'],
    }),
    createSiteAssignment: build.mutation<UserSite, { userId: string; siteId: string }>({
      query: (body) => ({ url: '/site-assignments', method: 'POST', body }),
      invalidatesTags: ['SiteAssignment'],
    }),
    removeSiteAssignment: build.mutation<{ deleted: true }, string>({
      query: (id) => ({ url: `/site-assignments/${id}`, method: 'DELETE' }),
      invalidatesTags: ['SiteAssignment'],
    }),
  }),
});

export const {
  useGetSiteAssignmentsQuery,
  useGetMySiteAssignmentsQuery,
  useCreateSiteAssignmentMutation,
  useRemoveSiteAssignmentMutation,
} = siteAssignmentsApi;
