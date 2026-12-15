import { View, StyleSheet } from 'react-native';
import { Brand } from '@/constants/theme';

// Mirrors frontend/components/logo.tsx (an inline SVG) using plain Views,
// scaled from the same 40x40 coordinate space, since React Native can't
// render <svg> without an extra native dependency.
export function Logo({ size = 72 }: { size?: number }) {
  const s = size / 40;

  return (
    <View style={[styles.background, { width: size, height: size, borderRadius: 10 * s }]}>
      <View style={[styles.clipboardBody, { left: 11 * s, top: 13 * s, width: 18 * s, height: 20 * s, borderRadius: 2.5 * s }]} />
      <View style={[styles.clip, { left: 16 * s, top: 10 * s, width: 8 * s, height: 5 * s, borderRadius: 2 * s }]} />
      <View style={[styles.line, { left: 14 * s, top: 19 * s, width: 12 * s, height: 1.5 * s, borderRadius: 0.75 * s }]} />
      <View style={[styles.line, { left: 14 * s, top: 22.5 * s, width: 9 * s, height: 1.5 * s, borderRadius: 0.75 * s }]} />
      <View style={[styles.line, { left: 14 * s, top: 26 * s, width: 10 * s, height: 1.5 * s, borderRadius: 0.75 * s }]} />
      <View style={[styles.dot, { left: 24 * s, top: 24 * s, width: 12 * s, height: 12 * s, borderRadius: 6 * s }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: Brand.navy, overflow: 'hidden' },
  clipboardBody: { position: 'absolute', backgroundColor: Brand.white },
  clip: { position: 'absolute', backgroundColor: Brand.amber },
  line: { position: 'absolute', backgroundColor: Brand.navy, opacity: 0.25 },
  dot: { position: 'absolute', backgroundColor: Brand.amber },
});
