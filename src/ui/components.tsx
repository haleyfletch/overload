import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, useColors } from './theme.ts';

/* ---------- layout ---------- */

export function Screen({ title, right, children, scroll = true, footer }: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
}) {
  const c = useColors();
  const body = <View style={styles.inner}>{children}</View>;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      {title != null || right != null ? (
        <View style={[styles.header, styles.inner]}>
          <View style={{ flex: 1 }}>{typeof title === 'string' ? <Text style={[styles.title, { color: c.ink }]}>{title}</Text> : title}</View>
          {right ? <View style={styles.row}>{right}</View> : null}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 140 }}>{body}</ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[styles.row, { gap }, style]}>{children}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, style]}>{children}</View>;
}

/* ---------- text ---------- */

export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[styles.h2, { color: c.ink }, style]}>{children}</Text>;
}

export function Body({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useColors();
  return <Text numberOfLines={numberOfLines} style={[{ color: c.ink, fontSize: font.body, lineHeight: 22 }, style]}>{children}</Text>;
}

export function Muted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useColors();
  return <Text numberOfLines={numberOfLines} style={[{ color: c.mute, fontSize: font.small, lineHeight: 20 }, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.mute, fontSize: font.small, marginTop: 14, marginBottom: 6 }}>{children}</Text>;
}

/* ---------- controls ---------- */

type BtnKind = 'default' | 'red' | 'green' | 'ghost';

export function Button({ label, onPress, kind = 'default', small, block, disabled, style, accessibilityLabel }: {
  label: ReactNode;
  onPress: () => void;
  kind?: BtnKind;
  small?: boolean;
  block?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const bg = kind === 'red' ? c.red : kind === 'green' ? c.green : kind === 'ghost' ? 'transparent' : c.field;
  const fg = kind === 'red' || kind === 'green' ? '#fff' : kind === 'ghost' ? c.red : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSm,
        block && { alignSelf: 'stretch' },
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {typeof label === 'string' ? <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 15 : 16 }}>{label}</Text> : label}
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, format, accessibilityLabel }: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <View style={styles.row} accessibilityLabel={accessibilityLabel}>
      <Pressable accessibilityRole="button" accessibilityLabel="Decrease" onPress={() => set(value - step)} style={[styles.stepBtn, { backgroundColor: c.field }]}>
        <Text style={{ color: c.ink, fontSize: 20, fontWeight: '700' }}>−</Text>
      </Pressable>
      <Text style={{ color: c.ink, minWidth: 40, textAlign: 'center', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {format ? format(value) : value}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Increase" onPress={() => set(value + step)} style={[styles.stepBtn, { backgroundColor: c.field }]}>
        <Text style={{ color: c.ink, fontSize: 20, fontWeight: '700' }}>+</Text>
      </Pressable>
    </View>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={[styles.row, { backgroundColor: c.field, borderRadius: 10, padding: 3, alignSelf: 'flex-start', gap: 2 }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: 8, backgroundColor: on ? c.card : 'transparent' }}
          >
            <Text style={{ color: on ? c.ink : c.mute, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', borderRadius: 99, backgroundColor: on ? c.ink : c.field }}
          >
            <Text style={{ color: on ? c.bg : c.mute, fontWeight: '600', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Field(props: TextInputProps) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.mute}
      {...props}
      style={[{ backgroundColor: c.field, color: c.ink, borderRadius: radius.md, minHeight: 44, paddingHorizontal: 12, fontSize: 16 }, props.style]}
    />
  );
}

export function Pill({ children, tone = 'mute' }: { children: ReactNode; tone?: 'mute' | 'green' }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: tone === 'green' ? c.greenBg : c.field, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color: tone === 'green' ? c.green : c.mute, fontSize: 13, fontWeight: tone === 'green' ? '700' : '500' }}>{children}</Text>
    </View>
  );
}

/* ---------- bottom sheet ---------- */

export function Sheet({ visible, onClose, title, right, children }: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} onPress={onClose} />
        <View style={{ maxHeight: '92%', backgroundColor: c.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: insets.bottom + 12 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.line, alignSelf: 'center', marginTop: 8 }} />
          <View style={[styles.inner, styles.row, { paddingTop: 10, paddingBottom: 6, gap: 8 }]}>
            <Text style={[styles.h2, { color: c.ink, flex: 1, marginVertical: 0 }]} numberOfLines={2}>{title}</Text>
            {right ?? <Button small label="Done" onPress={onClose} />}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>
            <View style={styles.inner}>{children}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingTop: 6, paddingBottom: 4 },
  title: { fontSize: font.title, fontWeight: '800', letterSpacing: -0.5 },
  h2: { fontSize: font.h2, fontWeight: '800', marginTop: 22, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginVertical: 6 },
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  btnSm: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10 },
  stepBtn: { width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
