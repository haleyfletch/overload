import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useActiveWorkout, useTicker } from '../state/ActiveWorkout.tsx';
import { mmss } from './format.ts';
import { useColors } from './theme.ts';

/** Docked rest countdown with −15 / +15 / Skip. Renders nothing when no timer is running. */
export function RestBar({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { rest, adjustRest, stopRest } = useActiveWorkout();
  const now = useTicker(!!rest, 250);
  if (!rest) return null;
  const left = (rest.endsAt - now) / 1000;
  const pct = Math.min(1, Math.max(0, 1 - left / rest.total));
  const doneNow = left <= 0;
  const btn = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 10, justifyContent: 'center', backgroundColor: 'rgba(127,127,127,0.28)' }}>
      <Text style={{ color: c.bg, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + bottomOffset + 8, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ width: '94%', maxWidth: 620, backgroundColor: doneNow ? c.green : c.ink, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, paddingLeft: 14, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct * 100}%`, backgroundColor: c.green, opacity: 0.35 }} />
        <Text style={{ flex: 1, color: c.bg, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
          {doneNow ? 'Go!' : mmss(left)} <Text style={{ fontSize: 13, fontWeight: '500' }}>rest</Text>
        </Text>
        {btn('−15', () => adjustRest(-15))}
        {btn('+15', () => adjustRest(15))}
        {btn('Skip', stopRest)}
      </View>
    </View>
  );
}
