import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from './store';

export type QueuedRequestType = 'work-done' | 'demand' | 'grn';
export type QueuedStatus = 'queued' | 'syncing' | 'failed';

export interface QueuedPhoto {
  localUri: string;
  fileName: string;
  fileType: string;
}

export interface QueuedRequest {
  id: string;
  requestType: QueuedRequestType;
  // The create-mutation body, minus photoUrls (those come from pendingPhotos
  // below until uploaded, then get merged back in at sync time). Opaque here
  // — cast back to the right CreateXRequestBody at the point of use.
  payload: unknown;
  pendingPhotos: QueuedPhoto[];
  // Already-uploaded photo URLs present at the time of queuing (e.g. picked
  // while briefly online, then connectivity dropped before submit).
  uploadedPhotoUrls: string[];
  status: QueuedStatus;
  error: string | null;
  createdAt: string;
}

interface OfflineQueueState {
  items: QueuedRequest[];
  hydrated: boolean;
}

const initialState: OfflineQueueState = {
  items: [],
  hydrated: false,
};

const offlineQueueSlice = createSlice({
  name: 'offlineQueue',
  initialState,
  reducers: {
    hydrate(state, action: PayloadAction<QueuedRequest[]>) {
      state.items = action.payload;
      state.hydrated = true;
    },
    enqueue(
      state,
      action: PayloadAction<{
        requestType: QueuedRequestType;
        payload: unknown;
        pendingPhotos: QueuedPhoto[];
        uploadedPhotoUrls: string[];
      }>,
    ) {
      state.items.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        requestType: action.payload.requestType,
        payload: action.payload.payload,
        pendingPhotos: action.payload.pendingPhotos,
        uploadedPhotoUrls: action.payload.uploadedPhotoUrls,
        status: 'queued',
        error: null,
        createdAt: new Date().toISOString(),
      });
    },
    markSyncing(state, action: PayloadAction<string>) {
      const item = state.items.find((i) => i.id === action.payload);
      if (item) { item.status = 'syncing'; item.error = null; }
    },
    markFailed(state, action: PayloadAction<{ id: string; error: string }>) {
      const item = state.items.find((i) => i.id === action.payload.id);
      if (item) { item.status = 'failed'; item.error = action.payload.error; }
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.id !== action.payload);
    },
    retryItem(state, action: PayloadAction<string>) {
      const item = state.items.find((i) => i.id === action.payload);
      if (item) { item.status = 'queued'; item.error = null; }
    },
  },
});

export const { hydrate, enqueue, markSyncing, markFailed, removeItem, retryItem } = offlineQueueSlice.actions;
export default offlineQueueSlice.reducer;

export const selectOfflineQueue = (state: RootState) => state.offlineQueue.items;
export const selectOfflineQueueByType = (type: QueuedRequestType) => (state: RootState) =>
  state.offlineQueue.items.filter((i) => i.requestType === type);
