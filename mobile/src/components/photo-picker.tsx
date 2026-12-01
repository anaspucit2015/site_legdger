import { useEffect, useRef } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePhotoUpload } from '@/hooks/use-photo-upload';
import { Brand } from '@/constants/theme';

export function PhotoPicker({
  label,
  initialUrls = [],
  onChange,
  onUploadingChange,
}: {
  label: string;
  initialUrls?: string[];
  onChange: (objectUrls: string[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const { photos, pickFromLibrary, takePhoto, removePhoto, objectUrls, isUploading } = usePhotoUpload(initialUrls);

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
