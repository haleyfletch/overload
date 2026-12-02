import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { newSyncable, type Template } from '../../src/core/index.ts';
import { useActiveWorkout, useTicker } from '../../src/state/ActiveWorkout.tsx';
import { useAppData } from '../../src/state/AppData.tsx';
import { Button, Card, H2, Muted, Row, Screen } from '../../src/ui/components.tsx';
import { useDialog } from '../../src/ui/Dialog.tsx';
import { defaultWorkoutName, mmss } from '../../src/ui/format.ts';
import { useColors } from '../../src/ui/theme.ts';

const EXAMPLES: [string, [string, number][]][] = [
  ['Upper body', [['b-bench-press-barbell', 3], ['b-row-dumbbell', 3], ['b-shoulder-press-dumbbell', 3], ['b-lat-pulldown-cable', 3], ['b-triceps-pushdown-cable', 2], ['b-bicep-curl-dumbbell', 2]]],
  ['Lower body', [['b-squat-barbell', 3], ['b-romanian-deadlift-barbell', 3], ['b-leg-press-machine', 3], ['b-lying-leg-curl-machine', 3], ['b-standing-calf-raise-machine', 3]]],
];

export default function StartScreen() {
  const c = useColors();
  const app = useAppData();
  const { active, start } = useActiveWorkout();
  const ask = useDialog();
  const now = useTicker(!!active);

  const begin = async (name: string, t: Template | null) => {
    if (active) {
      const v = await ask({
        title: 'Workout in progress',
        message: `Finish or cancel "${active.name}" before starting another.`,
        buttons: [{ label: 'Go to current workout', value: 'go', kind: 'red' }, { label: 'Close', value: 'close' }],
      });
      if (v === 'go') router.push('/workout');
      return;
    }
    start(name, t?.items ?? [], t?.id ?? null);
    router.push('/workout');
  };

  const addExamples = async () => {
    for (const [name, items] of EXAMPLES) {
      await app.store.saveTemplate({ ...newSyncable(), name, items: items.map(([exerciseId, sets]) => ({ exerciseId, sets })) });
    }
  };

  return (
    <Screen title="Start workout">
      {active ? (
        <Card style={{ backgroundColor: c.greenBg, borderColor: c.green }}>
          <Row>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.ink, fontWeight: '700', fontSize: 17 }}>{active.name}</Text>
              <Muted>In progress · {mmss((now - active.startedAt) / 1000)}</Muted>
            </View>
            <Button kind="green" label="Resume" onPress={() => router.push('/workout')} />
          </Row>
        </Card>
      ) : (
        <Button kind="red" block label="Start an empty workout" onPress={() => void begin(defaultWorkoutName(), null)} style={{ marginTop: 4 }} />
      )}

      <Row style={{ marginTop: 18 }}>
        <H2 style={{ flex: 1, marginTop: 0, marginBottom: 0 }}>Templates</H2>
        <Button small label="+ Template" onPress={() => router.push('/template/new')} />
      </Row>

      {app.ready && app.templates.length === 0 ? (
        <Card>
          <Muted>No templates yet. A template is a routine you can repeat, like "Push day".</Muted>
          <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <Button small kind="red" label="Create a template" onPress={() => router.push('/template/new')} />
            <Button small label="Add two examples" onPress={() => void addExamples()} />
          </Row>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
        {app.templates.map((t) => (
          <Card key={t.id} style={{ flexGrow: 1, flexBasis: 260, marginVertical: 0 }}>
            <Row>
              <Text style={{ flex: 1, color: c.ink, fontSize: 19, fontWeight: '800' }}>{t.name}</Text>
              <Button small label="Edit" onPress={() => router.push(`/template/${t.id}`)} />
            </Row>
            <View style={{ marginVertical: 8 }}>
              {t.items.slice(0, 6).map((i, k) => (
                <Muted key={k} numberOfLines={1}>{i.sets} × {app.label(i.exerciseId)}</Muted>
              ))}
              {t.items.length > 6 ? <Muted>+ {t.items.length - 6} more</Muted> : null}
              {t.items.length === 0 ? <Muted>No exercises yet</Muted> : null}
            </View>
            <Button small kind="red" label="Start" onPress={() => void begin(t.name, t)} />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
