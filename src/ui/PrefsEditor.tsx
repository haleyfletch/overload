import { View } from 'react-native';
import type { ID } from '../core/index.ts';
import { useAppData } from '../state/AppData.tsx';
import { Button, Chips, Label, Muted, Row, Stepper } from './components.tsx';
import { mmss } from './format.ts';

const PRESETS: [number, number, string][] = [[3, 5, 'Strength'], [6, 10, 'Mid'], [8, 12, 'Size'], [12, 20, 'Pump']];
const RESTS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

/** Per-exercise rep range and rest time. The rep range drives the overload suggestions. */
export function PrefsEditor({ exerciseId }: { exerciseId: ID }) {
  const { prefsFor, updatePrefs } = useAppData();
  const p = prefsFor(exerciseId);
  return (
    <View>
      <Label>Target rep range (drives suggestions)</Label>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        <Stepper value={p.repMin} min={1} max={50} onChange={(v) => void updatePrefs(exerciseId, { repMin: v })} accessibilityLabel="Minimum reps" />
        <Muted>to</Muted>
        <Stepper value={p.repMax} min={1} max={50} onChange={(v) => void updatePrefs(exerciseId, { repMax: v })} accessibilityLabel="Maximum reps" />
      </Row>
      <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 10 }}>
        {PRESETS.map(([a, b, l]) => (
          <Button key={l} small label={`${l} ${a}–${b}`} kind={p.repMin === a && p.repMax === b ? 'green' : 'default'} onPress={() => void updatePrefs(exerciseId, { repMin: a, repMax: b })} />
        ))}
      </Row>
      <Label>Rest timer</Label>
      <Chips<string>
        value={String(p.restSec)}
        onChange={(v) => void updatePrefs(exerciseId, { restSec: Number(v) })}
        options={RESTS.map((s) => ({ label: s ? mmss(s) : 'Off', value: String(s) }))}
      />
    </View>
  );
}
