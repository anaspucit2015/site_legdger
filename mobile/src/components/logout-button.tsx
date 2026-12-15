import { Pressable, Text, StyleSheet } from 'react-native';
import { useAppDispatch } from '@/store/hooks';
import { clearCredentials } from '@/store/authSlice';
import { clearAuth } from '@/auth/secureStore';
import { Brand } from '@/constants/theme';

export function LogoutButton() {
  const dispatch = useAppDispatch();

  async function handleLogout() {
    await clearAuth();
    dispatch(clearCredentials());
  }

  return (
    <Pressable onPress={handleLogout} style={styles.button}>
      <Text style={styles.text}>Log out</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { padding: 12, alignItems: 'center' },
  text: { color: Brand.rust, fontSize: 16, fontWeight: '600' },
});
