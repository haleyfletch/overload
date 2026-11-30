/**
 * The single place that decides which storage the app uses.
 * To move to account-based storage later, return a different DataStore here.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DataStore } from './DataStore.ts';
import { LocalStore } from './LocalStore.ts';

export function createStore(): DataStore {
  // AsyncStorage uses localStorage on web and native storage on iOS/Android.
  return new LocalStore(AsyncStorage);
}
