import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@/api/baseApi';
import authReducer from './authSlice';
import offlineQueueReducer from './offlineQueueSlice';
import { saveQueuedRequests } from './offlineQueuePersistence';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    offlineQueue: offlineQueueReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Persist the offline queue to disk on every change, after hydration has
// happened once (otherwise the initial empty state would overwrite whatever
// was just loaded from disk, in the brief window before hydrate() runs).
let lastQueueRef = store.getState().offlineQueue.items;
store.subscribe(() => {
  const state = store.getState().offlineQueue;
  if (!state.hydrated) return;
  if (state.items !== lastQueueRef) {
    lastQueueRef = state.items;
    saveQueuedRequests(state.items);
  }
});
