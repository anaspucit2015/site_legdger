import { useCallback, useMemo, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { useGetPresignedUrlMutation } from '@/api/uploadsApi';
import { useNetworkStatus } from './use-network-status';
import { uploadPhotoToR2, guessMimeType } from '@/lib/uploadPhoto';

export interface PendingPhoto {
  localUri: string;
  objectUrl: string | null;
  fileName: string;
  fileType: string;
  uploading: boolean;
  // true once picked while offline — still needs an upload, but this isn't
  // an error state, just "not yet attempted."
  pendingOffline: boolean;
  error: string | null;
}

// Uploads go straight from the device to R2 via the existing presigned-URL
// flow — the backend never sees the bytes, only the resulting objectUrl.
// While offline, a photo is kept local-only (pendingOffline: true) instead of
// attempting (and failing) the upload — the offline sync engine uploads it
// later, at submit-sync time, via the same uploadPhotoToR2 helper.
export function usePhotoUpload(initialUrls: string[] = []) {
  const [photos, setPhotos] = useState<PendingPhoto[]>(
    initialUrls.map((url) => ({
      localUri: url, objectUrl: url, fileName: '', fileType: '', uploading: false, pendingOffline: false, error: null,
    })),
  );
  const [getPresignedUrl] = useGetPresignedUrlMutation();
  const { isOffline } = useNetworkStatus();

  const uploadOne = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      const localUri = asset.uri;
      const fileType = asset.mimeType ?? guessMimeType(localUri);
      const fileName = asset.fileName ?? localUri.split('/').pop() ?? 'photo.jpg';

      if (isOffline) {
        setPhotos((prev) => [
          ...prev,
          { localUri, objectUrl: null, fileName, fileType, uploading: false, pendingOffline: true, error: null },
        ]);
        return;
      }

      setPhotos((prev) => [
        ...prev,
        { localUri, objectUrl: null, fileName, fileType, uploading: true, pendingOffline: false, error: null },
      ]);

      try {
        const objectUrl = await uploadPhotoToR2(getPresignedUrl, { localUri, fileName, fileType });
        setPhotos((prev) =>
          prev.map((p) => (p.localUri === localUri ? { ...p, objectUrl, uploading: false } : p)),
        );
      } catch {
        setPhotos((prev) =>
          prev.map((p) => (p.localUri === localUri ? { ...p, uploading: false, error: 'Upload failed — try again' } : p)),
        );
      }
    },
    [getPresignedUrl, isOffline],
  );

  const pickFromLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled || !result.assets?.length) return;
    await uploadOne(result.assets[0]);
  }, [uploadOne]);

  const takePhoto = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (result.canceled || !result.assets?.length) return;
    await uploadOne(result.assets[0]);
  }, [uploadOne]);

  const removePhoto = useCallback((localUri: string) => {
    setPhotos((prev) => prev.filter((p) => p.localUri !== localUri));
  }, []);

  const objectUrls = photos.flatMap((p) => (p.objectUrl ? [p.objectUrl] : []));
  const isUploading = photos.some((p) => p.uploading);
  const pendingPhotos = useMemo(
    () => photos.filter((p) => p.pendingOffline).map((p) => ({ localUri: p.localUri, fileName: p.fileName, fileType: p.fileType })),
    [photos],
  );

  return { photos, pickFromLibrary, takePhoto, removePhoto, objectUrls, isUploading, pendingPhotos };
}
