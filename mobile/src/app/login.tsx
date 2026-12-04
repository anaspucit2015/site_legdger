import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLoginMutation } from '@/api/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/authSlice';
import { saveAuth } from '@/auth/secureStore';
import { Brand } from '@/constants/theme';
import { Logo } from '@/components/logo';

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logoWrap}>
          <Logo size={72} />
        </View>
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
        <View style={styles.passwordWrap}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            placeholder="Password"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <Pressable style={styles.eyeButton} onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={Brand.textMuted} />
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          onPress={handleSubmit}
          disabled={isLoading || !email || !password}
        >
          {isLoading ? <ActivityIndicator color={Brand.white} /> : <Text style={styles.buttonText}>Log in</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Brand.paper },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: Brand.paper },
  logoWrap: { alignItems: 'center', marginBottom: 4 },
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
  passwordWrap: { justifyContent: 'center' },
  passwordInput: { paddingRight: 44 },
  eyeButton: { position: 'absolute', right: 12, padding: 4 },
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
