import { StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '@/store/hooks';
import { LogoutButton } from '@/components/logout-button';

export function PlaceholderScreen({ title, note }: { title: string; note: string }) {
  const user = useAppSelector((state) => state.auth.user);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.note}>{note}</Text>
      {user && <Text style={styles.user}>{user.name} — {user.role}</Text>}
      <LogoutButton />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  note: { fontSize: 14, color: '#666', textAlign: 'center' },
  user: { fontSize: 12, color: '#999' },
});
