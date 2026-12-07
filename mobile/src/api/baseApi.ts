import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from '@/store/store';
import { clearAuth } from '@/auth/secureStore';
import { clearCredentials } from '@/store/authSlice';

// EXPO_PUBLIC_-prefixed env vars are inlined at build time and readable on
// the client — see https://docs.expo.dev/guides/environment-variables/.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

const baseQueryWithReauth: typeof rawBaseQuery = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  if (result.error?.status === 401) {
    await clearAuth();
    api.dispatch(clearCredentials());
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['WorkDoneRequest', 'DemandRequest', 'GoodsReceipt', 'Contractor'],
  endpoints: () => ({}),
});
