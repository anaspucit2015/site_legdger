import { useEffect, useRef } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePhotoUpload, type PendingPhoto } from '@/hooks/use-photo-upload';
import { Brand } from '@/constants/theme';

export function PhotoPicker({
  label,
  initialUrls = [],
  onChange,
  onUploadingChange,
  onPendingChange,
}: {
  label: string;
  initialUrls?: string[];
  onChange: (objectUrls: string[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  // Photos picked while offline — not yet uploaded. The offline sync engine
  // uploads these at sync time; the form must carry them through to the
  // queued payload rather than silently dropping them (objectUrls only ever
  // contains already-uploaded photos).
  onPendingChange?: (pending: Pick<PendingPhoto, 'localUri' | 'fileName' | 'fileType'>[]) => void;
}) {
  const { photos, pickFromLibrary, takePhoto, removePhoto, objectUrls, isUploading, pendingPhotos } = usePhotoUpload(initialUrls);

  const lastUrls = useRef<string>('');
  useEffect(() => {
    const key = objectUrls.join(',');
    if (key !== lastUrls.current) {
      lastUrls.current = key;
      onChange(objectUrls);
    }
  }, [objectUrls, onChange]);

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  const lastPending = useRef<string>('');
  useEffect(() => {
    const key = pendingPhotos.map((p) => p.localUri).join(',');
    if (key !== lastPending.current) {
      lastPending.current = key;
      onPendingChange?.(pendingPhotos);
    }
  }, [pendingPhotos, onPendingChange]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row}>
          {photos.map((p) => (
            <View key={p.localUri} style={styles.thumbWrap}>
              <Image source={{ uri: p.localUri }} style={styles.thumb} />
              {p.uploading && (
                <View style={styles.overlay}>
                  <ActivityIndicator color="#fff" size="small" />
                </View>
              )}
              {p.error && (
                <View style={[styles.overlay, styles.errorOverlay]}>
                  <Text style={styles.errorText}>!</Text>
                </View>
              )}
              {p.pendingOffline && (
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingText}>Will upload later</Text>
                </View>
              )}
              <Pressable style={styles.removeBtn} onPress={() => removePhoto(p.localUri)}>
                <Text style={styles.removeText}>×</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={takePhoto}>
          <Text style={styles.actionText}>Take Photo</Text>
        </Pressable>
        <Pressable style={styles.actionBtn} onPress={pickFromLibrary}>
          <Text style={styles.actionText}>Choose from Gallery</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600', color: Brand.textSecondary },
  row: { flexGrow: 0 },
  thumbWrap: { marginRight: 10, position: 'relative' },
  thumb: { width: 84, height: 84, borderRadius: 10, backgroundColor: Brand.border },
  overlay: {
    position: 'absolute',
    inset: 0,
    borderRadius: 10,
    backgroundColor: 'rgba(27,58,92,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorOverlay: { backgroundColor: 'rgba(196,82,46,0.7)' },
  errorText: { color: Brand.white, fontWeight: '700', fontSize: 18 },
  pendingBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 3,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: 'rgba(27,58,92,0.75)',
    alignItems: 'center',
  },
  pendingText: { color: Brand.white, fontSize: 9, fontWeight: '600' },
  removeBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Brand.rust,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: Brand.white, fontSize: 14, lineHeight: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { color: Brand.navy, fontWeight: '600', fontSize: 14 },
});
