import * as FileSystem from 'expo-file-system/legacy';

export interface PhotoRef {
  localUri: string;
  fileName: string;
  fileType: string;
}

type GetPresignedUrl = (args: { fileName: string; fileType: string }) => {
  unwrap: () => Promise<{ presignedUrl: string; objectUrl: string }>;
};

// Shared by the live picker (use-photo-upload.ts) and the offline sync engine
// (use-offline-sync.ts) so both paths upload exactly the same way — straight
// from disk via FileSystem.uploadAsync, never fetch(uri).blob() (see the
// comment in use-photo-upload.ts for why that silently corrupts uploads).
export async function uploadPhotoToR2(getPresignedUrl: GetPresignedUrl, photo: PhotoRef): Promise<string> {
  const { presignedUrl, objectUrl } = await getPresignedUrl({
    fileName: photo.fileName,
    fileType: photo.fileType,
  }).unwrap();

  const result = await FileSystem.uploadAsync(presignedUrl, photo.localUri, {
    httpMethod: 'PUT',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { 'Content-Type': photo.fileType },
  });
  if (result.status < 200 || result.status >= 300) throw new Error('Upload failed');

  return objectUrl;
}

export function guessMimeType(uri: string): string {
  if (uri.endsWith('.png')) return 'image/png';
  if (uri.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
