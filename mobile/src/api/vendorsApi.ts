import { baseApi } from './baseApi';
import type { VendorRef } from '@/types/requests';

export const vendorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /vendors/active has no role guard beyond being logged in — open to
    // a contractor's own JWT, used for the optional vendor on a Demand Request.
    getActiveVendors: build.query<VendorRef[], void>({
      query: () => '/vendors/active',
    }),
  }),
});

export const { useGetActiveVendorsQuery } = vendorsApi;
