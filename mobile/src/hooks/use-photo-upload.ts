import { useCallback, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { useGetPresignedUrlMutation } from '@/api/uploadsApi';

export interface PendingPhoto {
  localUri: string;
  objectUrl: string | null;
  uploading: boolean;
  error: string | null;
}

// Uploads go straight from the device to R2 via the existing presigned-URL
// flow — the backend never sees the bytes, only the resulting objectUrl.
export function usePhotoUpload(initialUrls: string[] = []) {
  const [photos, setPhotos] = useState<PendingPhoto[]>(
    initialUrls.map((url) => ({ localUri: url, objectUrl: url, uploading: false, error: null })),
  );
  const [getPresignedUrl] = useGetPresignedUrlMutation();

  const uploadOne = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      const localUri = asset.uri;
      const fileType = asset.mimeType ?? guessMimeType(localUri);
      const fileName = asset.fileName ?? localUri.split('/').pop() ?? 'photo.jpg';

      setPhotos((prev) => [...prev, { localUri, objectUrl: null, uploading: true, error: null }]);

      try {
        const { presignedUrl, objectUrl } = await getPresignedUrl({ fileName, fileType }).unwrap();
        const fileResponse = await fetch(localUri);
        const blob = await fileResponse.blob();
        const putResponse = await fetch(presignedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': fileType },
          body: blob,
        });
        if (!putResponse.ok) throw new Error('Upload failed');

        setPhotos((prev) =>
          prev.map((p) => (p.localUri === localUri ? { ...p, objectUrl, uploading: false } : p)),
        );
      } catch {
        setPhotos((prev) =>
          prev.map((p) => (p.localUri === localUri ? { ...p, uploading: false, error: 'Upload failed — try again' } : p)),
        );
      }
    },
    [getPresignedUrl],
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

  return { photos, pickFromLibrary, takePhoto, removePhoto, objectUrls, isUploading };
}

function guessMimeType(uri: string): string {
  if (uri.endsWith('.png')) return 'image/png';
  if (uri.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
