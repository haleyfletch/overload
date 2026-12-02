import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Muted } from '../ui/components.tsx';
import { useColors } from '../ui/theme.ts';
import { EMAIL_CODE_LOGIN } from '../config.ts';
import { supabase } from './supabase.ts';

/**
 * Sign in with Google, or with a 6-digit code sent by email.
 * The email code is typed into the app, so it also works inside an iPhone home-screen app,
 * where a sign-in link or Google page can open in Safari instead of the app.
 */
export function SignInScreen() {
  const c = useColors();
  const sb = supabase()!;
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const google = async () => {
    setMsg(null);
    if (Platform.OS !== 'web') { setMsg('Google sign-in on the iPhone app is coming with the native build. Use the email code for now.'); return; }
    setBusy(true);
    const base = typeof window !== 'undefined' ? window.location.origin + window.location.pathname.replace(/[^/]*$/, '') : undefined;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: base } });
    if (error) { setMsg(error.message); setBusy(false); }
  };

  const sendCode = async () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) { setMsg('Enter a valid email address.'); return; }
    setBusy(true); setMsg(null);
    const { error } = await sb.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setMsg(error.message); else { setSent(true); setMsg(`We sent a code to ${e}. It may take a minute.`); }
  };

  const verify = async () => {
    setBusy(true); setMsg(null);
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg(error.message.includes('expired') || error.message.includes('invalid') ? 'That code didn’t work. Check it, or send a new one.' : error.message);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, width: '100%', maxWidth: 440, alignSelf: 'center', gap: 12 }}>
        <Text style={{ color: c.green, fontSize: 40, fontWeight: '800' }}>↗</Text>
        <Text style={{ color: c.ink, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 }}>Overload</Text>
        <Muted style={{ fontSize: 16, marginBottom: 12 }}>Sign in to keep your workouts in your account, on any device.</Muted>

        {Platform.OS === 'web' ? (
          <>
            <Button block kind="red" disabled={busy} label="Continue with Google" onPress={() => void google()} />
            {EMAIL_CODE_LOGIN ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
              <Muted>or use an email code</Muted>
              <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
            </View> : null}
          </>
        ) : null}

        {EMAIL_CODE_LOGIN || Platform.OS !== 'web' ? <>
        <Field
          value={email}
          onChangeText={(t) => { setEmail(t); if (sent) { setSent(false); setCode(''); } }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          accessibilityLabel="Email"
        />
        {sent ? (
          <>
            <Field
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))}
              placeholder="Code from the email"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              accessibilityLabel="Sign-in code"
              style={{ fontSize: 22, letterSpacing: 4, textAlign: 'center' }}
            />
            <Button block kind="green" disabled={busy || code.length < 6} label="Sign in" onPress={() => void verify()} />
            <Button block kind="ghost" disabled={busy} label="Send a new code" onPress={() => void sendCode()} />
          </>
        ) : (
          <Button block disabled={busy} label="Email me a sign-in code" onPress={() => void sendCode()} />
        )}
        </> : null}
        {msg ? <Text style={{ color: c.mute, fontSize: 15, textAlign: 'center' }}>{msg}</Text> : null}
      </View>
    </SafeAreaView>
  );
}
