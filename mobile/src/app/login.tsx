import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useLoginMutation } from '@/api/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/authSlice';
import { saveAuth } from '@/auth/secureStore';
import { Brand } from '@/constants/theme';

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    try {
      const result = await login({ email: email.trim(), password }).unwrap();
      await saveAuth(result.accessToken, result.user);
      dispatch(setCredentials({ token: result.accessToken, user: result.user }));
    } catch {
      setError('Invalid email or password');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>SiteLedger</Text>
      <Text style={styles.subtitle}>Contractor &amp; Site Supervisor</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={handleSubmit}
        disabled={isLoading || !email || !password}
      >
        {isLoading ? <ActivityIndicator color={Brand.white} /> : <Text style={styles.buttonText}>Log in</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: Brand.paper },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', color: Brand.textPrimary },
  subtitle: { fontSize: 14, color: Brand.textSecondary, textAlign: 'center', marginBottom: 24 },
  input: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: Brand.textPrimary,
    backgroundColor: Brand.white,
  },
  error: { color: Brand.rust, textAlign: 'center' },
  button: {
    backgroundColor: Brand.navy,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: Brand.white, fontSize: 16, fontWeight: '600' },
});
