import { baseApi } from './baseApi';
import type { MySiteAssignment } from '@/types/requests';

export const siteAssignmentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Self-scoped — the backend reads the caller's own id from the JWT and
    // never accepts a userId, so this can only ever return your own sites.
    getMySiteAssignments: build.query<MySiteAssignment[], void>({
      query: () => '/site-assignments/me',
    }),
  }),
});

export const { useGetMySiteAssignmentsQuery } = siteAssignmentsApi;
