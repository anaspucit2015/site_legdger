import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueuedRequest } from './offlineQueueSlice';

const QUEUE_KEY = 'sl_offline_queue';

export async function loadQueuedRequests(): Promise<QueuedRequest[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedRequest[];
  } catch {
    return [];
  }
}

export async function saveQueuedRequests(items: QueuedRequest[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}
