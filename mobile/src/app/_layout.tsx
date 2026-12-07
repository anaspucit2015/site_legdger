import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Provider } from 'react-redux';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { store } from '@/store/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCredentials, setBootstrapped } from '@/store/authSlice';
import { hydrate as hydrateOfflineQueue } from '@/store/offlineQueueSlice';
import { loadQueuedRequests } from '@/store/offlineQueuePersistence';
import { loadAuth } from '@/auth/secureStore';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const dispatch = useAppDispatch();
  const { token, user, bootstrapped } = useAppSelector((state) => state.auth);

  useEffect(() => {
    (async () => {
      const [auth, queuedRequests] = await Promise.all([loadAuth(), loadQueuedRequests()]);
      if (auth) dispatch(setCredentials(auth));
      dispatch(hydrateOfflineQueue(queuedRequests));
      dispatch(setBootstrapped());
      await SplashScreen.hideAsync();
    })();
  }, [dispatch]);

  if (!bootstrapped) {
    // Keep this minimal — the native splash screen is still showing on top
    // of it until hideAsync() resolves above.
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  const isAuthenticated = !!token && !!user;
  const isContractor = isAuthenticated && user!.role === 'contractor';
  const isSupervisor = isAuthenticated && user!.role === 'site_supervisor';
  const isUnsupportedRole = isAuthenticated && !isContractor && !isSupervisor;

  return (
    <Stack>
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={isContractor}>
        <Stack.Screen name="(contractor)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={isSupervisor}>
        <Stack.Screen name="(supervisor)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={isUnsupportedRole}>
        <Stack.Screen name="unsupported-role" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <RootNavigator />
    </Provider>
  );
}
