import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { ACCOUNTS_ENABLED, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config.ts';
import type { KVBackend } from '../data/RemoteKV.ts';

let client: SupabaseClient | null = null;

/** The shared Supabase client, or null when accounts aren't configured. Only the sign-in session is kept on the device. */
export function supabase(): SupabaseClient | null {
  if (!ACCOUNTS_ENABLED) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        // Web: the browser's localStorage (default). Native: AsyncStorage.
        ...(Platform.OS === 'web' ? {} : { storage: AsyncStorage }),
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: Platform.OS === 'web',
        flowType: 'pkce',
      },
    });
  }
  return client;
}

/** RemoteKV backend over the `user_data` table (see supabase/migrations). Row-level security limits it to the signed-in user. */
export function userDataBackend(sb: SupabaseClient, userId: string): KVBackend {
  return {
    async loadAll() {
      const out: { key: string; value: string }[] = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        const { data, error } = await sb.from('user_data').select('key,value').eq('owner_id', userId).range(from, from + page - 1);
        if (error) throw error;
        for (const r of (data ?? []) as { key: string; value: unknown }[]) out.push({ key: r.key, value: JSON.stringify(r.value) });
        if (!data || data.length < page) break;
      }
      return out;
    },
    async put(key, value) {
      const { error } = await sb
        .from('user_data')
        .upsert({ owner_id: userId, key, value: JSON.parse(value), updated_at: new Date().toISOString() }, { onConflict: 'owner_id,key' });
      if (error) throw error;
    },
    async remove(key) {
      const { error } = await sb.from('user_data').delete().eq('owner_id', userId).eq('key', key);
      if (error) throw error;
    },
  };
}
