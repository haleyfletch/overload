import { Switch, View } from 'react-native';
import type { ID } from '../core/index.ts';
import { useAppData } from '../state/AppData.tsx';
import { Body, Button, Chips, Label, Muted, Row, Stepper } from './components.tsx';
import { mmss } from './format.ts';

const PRESETS: [number, number, string][] = [[3, 5, 'Strength'], [6, 10, 'Mid'], [8, 12, 'Size'], [12, 20, 'Pump']];
const RESTS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

/** Per-exercise rep range and rest time. The rep range drives the overload suggestions. */
export function PrefsEditor({ exerciseId }: { exerciseId: ID }) {
  const { prefsFor, updatePrefs, isUnilateral } = useAppData();
  const p = prefsFor(exerciseId);
  const uni = isUnilateral(exerciseId);
  return (
    <View>
      <Row style={{ marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <Body>Single leg / single arm</Body>
          <Muted style={{ fontSize: 13 }}>Log left and right reps separately. Suggestions follow your weaker side.</Muted>
        </View>
        <Switch accessibilityLabel="Single leg or single arm" value={uni} onValueChange={(v) => void updatePrefs(exerciseId, { unilateral: v })} />
      </Row>
      <Label>Target rep range{uni ? ' per side' : ''} (drives suggestions)</Label>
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
