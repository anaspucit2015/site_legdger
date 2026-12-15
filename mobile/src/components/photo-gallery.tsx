import { useState } from 'react';
import { Dimensions, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand } from '@/constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export function PhotoGallery({ label, urls }: { label: string; urls: string[] }) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (urls.length === 0) return null;

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.photoRow}>
        {urls.map((url, index) => (
          <Pressable key={url} onPress={() => setViewerIndex(index)}>
            <Image source={{ uri: url }} style={styles.photo} />
          </Pressable>
        ))}
      </View>

      <Modal visible={viewerIndex !== null} animationType="fade" transparent onRequestClose={() => setViewerIndex(null)}>
        <View style={styles.backdrop}>
          <Pressable style={styles.closeButton} onPress={() => setViewerIndex(null)} hitSlop={12}>
            <Ionicons name="close" size={28} color={Brand.white} />
          </Pressable>
          {viewerIndex !== null && (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: viewerIndex * SCREEN_WIDTH, y: 0 }}
            >
              {urls.map((url) => (
                <View key={url} style={styles.page}>
                  <Image source={{ uri: url }} style={styles.fullImage} resizeMode="contain" />
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Brand.textMuted },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  photo: { width: 84, height: 84, borderRadius: 10, backgroundColor: Brand.border },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  closeButton: { position: 'absolute', top: 50, right: 20, zIndex: 1, padding: 8 },
  page: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  fullImage: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 },
});
