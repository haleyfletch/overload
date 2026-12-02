/**
 * In-app confirm dialog. React Native's Alert does nothing on the web, so the app uses this everywhere.
 * const ask = useDialog(); const v = await ask({ title, message, buttons: [{ label, value, kind }] });
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './components.tsx';
import { useColors } from './theme.ts';

export interface DialogButton<T> {
  label: string;
  value: T;
  kind?: 'default' | 'red' | 'green' | 'ghost';
}
interface DialogOpts<T> {
  title: string;
  message?: string;
  buttons: DialogButton<T>[];
}
type Ask = <T>(opts: DialogOpts<T>) => Promise<T | undefined>;

const Ctx = createContext<Ask | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const c = useColors();
  const [opts, setOpts] = useState<DialogOpts<unknown> | null>(null);
  const resolver = useRef<((v: unknown) => void) | null>(null);

  const ask = useCallback(<T,>(o: DialogOpts<T>) => new Promise<T | undefined>((resolve) => {
    resolver.current = resolve as (v: unknown) => void;
    setOpts(o as DialogOpts<unknown>);
  }), []);

  const close = (v: unknown) => {
    setOpts(null);
    const r = resolver.current;
    resolver.current = null;
    r?.(v);
  };

  return (
    <Ctx.Provider value={ask}>
      {children}
      <Modal visible={!!opts} transparent animationType="fade" onRequestClose={() => close(undefined)}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <Pressable accessibilityLabel="Dismiss" style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} onPress={() => close(undefined)} />
          {opts ? (
            <View style={{ backgroundColor: c.card, borderRadius: 16, padding: 18, width: '100%', maxWidth: 380, gap: 8 }}>
              <Text style={{ color: c.ink, fontSize: 21, fontWeight: '800' }}>{opts.title}</Text>
              {opts.message ? <Text style={{ color: c.mute, fontSize: 15, lineHeight: 21, marginBottom: 6 }}>{opts.message}</Text> : null}
              {opts.buttons.map((b, i) => (
                <Button key={i} label={b.label} kind={b.kind} block onPress={() => close(b.value)} />
              ))}
            </View>
          ) : null}
        </View>
      </Modal>
    </Ctx.Provider>
  );
}

export function useDialog(): Ask {
  const a = useContext(Ctx);
  if (!a) throw new Error('useDialog must be used inside <DialogProvider>');
  return a;
}

/* Small toast for confirmations ("Template saved"). */
const ToastCtx = createContext<(msg: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const c = useColors();
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 56, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ backgroundColor: c.ink, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, maxWidth: '90%' }}>
            <Text style={{ color: c.bg, fontWeight: '600', fontSize: 15 }}>{msg}</Text>
          </View>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
