import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectOfflineQueue, markSyncing, markFailed, removeItem } from '@/store/offlineQueueSlice';
import { useNetworkStatus } from './use-network-status';
import { useGetPresignedUrlMutation } from '@/api/uploadsApi';
import { uploadPhotoToR2 } from '@/lib/uploadPhoto';
import { useCreateWorkDoneRequestMutation, type CreateWorkDoneRequestBody } from '@/api/workDoneRequestsApi';
import { useCreateDemandRequestMutation, type CreateDemandRequestBody } from '@/api/demandRequestsApi';
import { useCreateGoodsReceiptMutation, type CreateGoodsReceiptBody } from '@/api/goodsReceiptsApi';

// Mounted once, inside the contractor section of the app (where the create
// mutations and an authenticated session are guaranteed). Walks the queue
// whenever connectivity is available — on mount (covers "queued while this
// session was offline, then the app was reopened already online") and on
// every offline→online transition. Items are processed one at a time, in
// order; a failure stops that item (marked `failed`, visible to the user)
// but never blocks the rest of the queue.
export function useOfflineSync() {
  const dispatch = useAppDispatch();
  const queue = useAppSelector(selectOfflineQueue);
  const { isOffline } = useNetworkStatus();

  const [createWorkDone] = useCreateWorkDoneRequestMutation();
  const [createDemand] = useCreateDemandRequestMutation();
  const [createGrn] = useCreateGoodsReceiptMutation();
  const [getPresignedUrl] = useGetPresignedUrlMutation();

  const runningRef = useRef(false);

  useEffect(() => {
    if (isOffline || runningRef.current) return;
    const eligible = queue.filter((item) => item.status === 'queued' || item.status === 'failed');
    if (eligible.length === 0) return;

    runningRef.current = true;
    (async () => {
      for (const item of eligible) {
        dispatch(markSyncing(item.id));
        try {
          const uploadedUrls = await Promise.all(
            item.pendingPhotos.map((photo) => uploadPhotoToR2(getPresignedUrl, photo)),
          );
          const photoUrls = [...item.uploadedPhotoUrls, ...uploadedUrls];

          if (item.requestType === 'work-done') {
            await createWorkDone({ ...(item.payload as CreateWorkDoneRequestBody), photoUrls }).unwrap();
          } else if (item.requestType === 'demand') {
            await createDemand(item.payload as CreateDemandRequestBody).unwrap();
          } else {
            await createGrn({ ...(item.payload as CreateGoodsReceiptBody), photoUrls }).unwrap();
          }

          dispatch(removeItem(item.id));
        } catch (err: any) {
          dispatch(
            markFailed({
              id: item.id,
              error: err?.data?.message ?? 'Sync failed — check your connection and try again',
            }),
          );
        }
      }
      runningRef.current = false;
    })();
  }, [isOffline, queue, dispatch, createWorkDone, createDemand, createGrn, getPresignedUrl]);
}
