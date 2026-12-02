/**
 * Decides where data lives and who is signed in, then renders the app with the right DataStore.
 *
 * - Accounts not configured in this build (or the test-only local mode): data on this device, as before.
 * - Configured and signed out: the sign-in screen.
 * - Signed in: data in the user's account (RemoteKV over Supabase). On first sign-in, offers to move
 *   any workouts saved on this device into the account, then removes them from the device.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { ACCOUNTS_ENABLED, forcedLocalMode } from '../config.ts';
import type { DataStore } from '../data/DataStore.ts';
import { LocalStore } from '../data/LocalStore.ts';
import { RemoteKV, type SyncStatus } from '../data/RemoteKV.ts';
import { StoreProvider } from '../data/StoreContext.tsx';
import { Button } from '../ui/components.tsx';
import { useDialog } from '../ui/Dialog.tsx';
import { useColors } from '../ui/theme.ts';
import { SignInScreen } from './SignInScreen.tsx';
import { supabase, userDataBackend } from './supabase.ts';

export interface Account {
  /** 'device' = no account, data stays on this device. */
  mode: 'device' | 'account';
  email: string | null;
  sync: SyncStatus;
  signOut(): Promise<void>;
}

const AccountCtx = createContext<Account>({ mode: 'device', email: null, sync: 'saved', signOut: async () => {} });
export const useAccount = () => useContext(AccountCtx);

const deviceStore = (): DataStore => new LocalStore(AsyncStorage);

export function AccountGate({ children }: { children: ReactNode }) {
  if (!ACCOUNTS_ENABLED || forcedLocalMode()) return <DeviceGate>{children}</DeviceGate>;
  return <SignedInGate>{children}</SignedInGate>;
}

function DeviceGate({ children }: { children: ReactNode }) {
  const store = useMemo(deviceStore, []);
  return <StoreProvider store={store}>{children}</StoreProvider>;
}

function SignedInGate({ children }: { children: ReactNode }) {
  const sb = supabase()!;
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void sb.auth.getSession().then(({ data }) => { if (alive) setSession(data.session); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    // Drop the ?code=… left in the address bar after a Google sign-in redirect.
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.search.includes('code=')) {
      setTimeout(() => window.history.replaceState(null, '', window.location.pathname), 1500);
    }
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [sb]);

  if (session === undefined) return <Splash text="Loading…" />;
  if (!session) return <SignInScreen />;
  return <AccountData key={session.user.id} userId={session.user.id} email={session.user.email ?? null}>{children}</AccountData>;
}

function AccountData({ userId, email, children }: { userId: string; email: string | null; children: ReactNode }) {
  const sb = supabase()!;
  const ask = useDialog();
  const [store, setStore] = useState<DataStore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncStatus>('saved');
  const kvRef = useRef<RemoteKV | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let off: (() => void) | null = null;
    setError(null);
    (async () => {
      const kv = await RemoteKV.open(userDataBackend(sb, userId));
      if (!alive) return;
      kvRef.current = kv;
      off = kv.onStatus(setSync);
      const remote = new LocalStore(kv);
      await offerToMoveDeviceData(remote, kv, ask);
      if (alive) setStore(remote);
    })().catch((e: unknown) => {
      if (alive) setError(e instanceof Error ? e.message : 'Could not reach the server.');
    });
    return () => { alive = false; off?.(); };
  }, [sb, userId, attempt, ask]);

  // Warn before closing the page with unsaved changes (web).
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const h = (e: { preventDefault(): void }) => { if (kvRef.current?.pendingCount) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await Promise.race([kvRef.current?.flush(), new Promise((r) => setTimeout(r, 5000))]);
    } finally {
      await sb.auth.signOut();
    }
  }, [sb]);

  if (error) {
    return (
      <Splash text={`Couldn’t load your workouts. ${error}`}>
        <Button kind="red" label="Try again" onPress={() => setAttempt((n) => n + 1)} />
        <Button kind="ghost" label="Sign out" onPress={() => void sb.auth.signOut()} />
      </Splash>
    );
  }
  if (!store) return <Splash text="Loading your workouts…" />;
  return (
    <AccountCtx.Provider value={{ mode: 'account', email, sync, signOut }}>
      <StoreProvider store={store}>{children}</StoreProvider>
    </AccountCtx.Provider>
  );
}

/** If this device has workouts from before accounts, offer to move them into the account. */
async function offerToMoveDeviceData(remote: LocalStore, kv: RemoteKV, ask: ReturnType<typeof useDialog>) {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('ov:'));
  if (!keys.length) return;
  const device = new LocalStore(AsyncStorage);
  const [workouts, templates, active] = await Promise.all([device.listWorkouts(), device.listTemplates(), device.getActiveWorkout()]);
  if (!workouts.length && !templates.length && !active) {
    await AsyncStorage.multiRemove(keys);
    return;
  }
  const what = [workouts.length ? `${workouts.length} workout${workouts.length > 1 ? 's' : ''}` : '', templates.length ? `${templates.length} template${templates.length > 1 ? 's' : ''}` : '']
    .filter(Boolean).join(' and ') || 'a workout in progress';
  const v = await ask({
    title: 'Move your workouts to your account?',
    message: `This phone has ${what} saved from before you signed in. Move them into your account so they’re saved online? They’ll be removed from this phone afterwards.`,
    buttons: [{ label: 'Move to my account', value: 'move', kind: 'red' }, { label: 'Not now', value: 'later' }],
  });
  if (v !== 'move') return;
  await remote.importSnapshot(await device.exportSnapshot());
  await kv.flush();
  await AsyncStorage.multiRemove(keys);
}

function Splash({ text, children }: { text: string; children?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 }}>
      {children ? null : <ActivityIndicator color={c.red} />}
      <Text style={{ color: c.mute, fontSize: 16, textAlign: 'center', maxWidth: 360 }}>{text}</Text>
      {children}
    </View>
  );
}
