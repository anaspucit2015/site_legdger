import { StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '@/store/hooks';
import { LogoutButton } from '@/components/logout-button';

export default function UnsupportedRoleScreen() {
  const user = useAppSelector((state) => state.auth.user);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>This app is for contractors and site supervisors</Text>
      <Text style={styles.subtitle}>
        {user ? `Signed in as ${user.name} (${user.role})` : 'Signed in'} — this role isn&apos;t supported in the
        mobile app. Use the SiteLedger web app instead.
      </Text>
      <LogoutButton />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center' },
});
