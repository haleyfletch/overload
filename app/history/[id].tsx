import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { e1rm, effectiveReps, fmtNum, repsLabel } from '../../src/core/index.ts';
import { useActiveWorkout } from '../../src/state/ActiveWorkout.tsx';
import { useAppData } from '../../src/state/AppData.tsx';
import { Button, Card, Muted, Screen } from '../../src/ui/components.tsx';
import { useDialog } from '../../src/ui/Dialog.tsx';
import { duration, longDateTime } from '../../src/ui/format.ts';
import { useColors } from '../../src/ui/theme.ts';
import { workoutVolume } from '../../src/ui/workoutStats.ts';

export default function WorkoutDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useAppData();
  const { active, start } = useActiveWorkout();
  const ask = useDialog();
  const w = app.workouts.find((x) => x.id === id);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/history'));

  if (!w) {
    return (
      <Screen title="Workout" right={<Button small label="Back" onPress={back} />}>
        <Muted>{app.ready ? 'This workout no longer exists.' : 'Loading…'}</Muted>
      </Screen>
    );
  }

  const repeat = async () => {
    if (active) {
      const v = await ask({ title: 'Workout in progress', message: `Finish or cancel "${active.name}" first.`, buttons: [{ label: 'Go to current workout', value: true, kind: 'red' }, { label: 'Close', value: false }] });
      if (v) router.push('/workout');
      return;
    }
    start(w.name, w.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.type !== 'warmup').length || e.sets.length })), w.templateId);
    router.push('/workout');
  };

  const remove = async () => {
    const v = await ask({
      title: 'Delete workout?',
      message: 'This removes it from History and from suggestions. It can’t be undone.',
      buttons: [{ label: 'Delete', value: true, kind: 'red' }, { label: 'Cancel', value: false }],
    });
    if (!v) return;
    await app.store.deleteWorkout(w.id);
    back();
  };

  return (
    <Screen title={w.name} right={<Button small label="Back" onPress={back} />}>
      <Muted>
        {longDateTime(w.startedAt)} · {duration((w.finishedAt ?? w.startedAt) - w.startedAt)} · {Math.round(workoutVolume(w)).toLocaleString()} {w.unit} total
      </Muted>
      {w.notes ? <Text style={{ color: c.ink, fontSize: 15, marginTop: 8 }}>{w.notes}</Text> : null}
      {w.exercises.map((e) => {
        let n = 0;
        return (
          <Card key={e.id}>
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16, marginBottom: 4 }}>{app.label(e.exerciseId)}</Text>
            {e.sets.filter((s) => s.done).map((s) => (
              <View key={s.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 3, alignItems: 'center' }}>
                <Text style={{ width: 24, color: s.type === 'warmup' ? c.warm : c.mute, fontWeight: '800' }}>{s.type === 'warmup' ? 'W' : ++n}</Text>
                <Text style={{ color: c.ink, fontSize: 15, fontVariant: ['tabular-nums'] }}>
                  {s.weight ? `${fmtNum(s.weight)} ${w.unit} × ` : ''}{repsLabel(s)}
                </Text>
                {s.isPR ? <Text style={{ color: c.green, fontWeight: '800', fontSize: 12 }}>PR</Text> : null}
                <Text style={{ marginLeft: 'auto', color: c.mute, fontSize: 13 }}>{s.weight && effectiveReps(s) ? `1RM ${Math.round(e1rm(s.weight, effectiveReps(s)))}` : ''}</Text>
              </View>
            ))}
          </Card>
        );
      })}
      <View style={{ gap: 8, marginTop: 12 }}>
        <Button block kind="red" label="Do this workout again" onPress={() => void repeat()} />
        <Button block label="Save as template" onPress={() => router.push(`/template/new?from=${w.id}`)} />
        <Button block kind="ghost" label="Delete workout" onPress={() => void remove()} />
      </View>
    </Screen>
  );
}
