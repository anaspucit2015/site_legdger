import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

// NetInfo reports two different things: `isConnected` (the radio is attached
// to a network) and `isInternetReachable` (a slightly-delayed check that the
// connection actually works — DNS resolves, a real request succeeds).
// `isConnected` can flip true several seconds before `isInternetReachable`
// catches up (DHCP/DNS still negotiating right after reconnecting) — firing
// a sync attempt in that window is what made the first post-reconnect sync
// slow/seemingly-hung in device testing. So: not connected is always
// offline; once connected, wait for `isInternetReachable` to resolve to
// `true` (not just non-false) before calling it online — `null` means
// "still determining," and we stay in the previous state until it settles.
export function useNetworkStatus() {
  const [isOffline, setIsOffline] = useState(false); // optimistic until the first event arrives

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) {
        setIsOffline(true);
        return;
      }
      if (state.isInternetReachable === true) setIsOffline(false);
      else if (state.isInternetReachable === false) setIsOffline(true);
      // isInternetReachable === null: still determining, leave as-is.
    });
    return unsubscribe;
  }, []);

  return { isOffline };
}
