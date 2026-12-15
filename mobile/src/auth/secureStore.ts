import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '@/types/auth';

// Android/iOS only — expo-secure-store is not supported on web, and this app
// is Android-only per the confirmed flow (mobile has no web target).
const TOKEN_KEY = 'sl_token';
const USER_KEY = 'sl_user';

export async function saveAuth(token: string, user: AuthUser): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function loadAuth(): Promise<{ token: string; user: AuthUser } | null> {
  const [token, rawUser] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(USER_KEY),
  ]);
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) as AuthUser };
  } catch {
    return null;
  }
}

export async function clearAuth(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}
