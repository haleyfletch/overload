import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { newId, type TemplateItem } from '../src/core/index.ts';
import { emptySet, useActiveWorkout, useTicker } from '../src/state/ActiveWorkout.tsx';
import { useAppData } from '../src/state/AppData.tsx';
import { Button, Row, Screen, Sheet } from '../src/ui/components.tsx';
import { useDialog, useToast } from '../src/ui/Dialog.tsx';
import { ExerciseCard } from '../src/ui/ExerciseCard.tsx';
import { ExercisePicker } from '../src/ui/ExercisePicker.tsx';
import { duration, mmss } from '../src/ui/format.ts';
import { PrefsEditor } from '../src/ui/PrefsEditor.tsx';
import { RestBar } from '../src/ui/RestBar.tsx';
import { workoutVolume } from '../src/ui/workoutStats.ts';
import { useColors } from '../src/ui/theme.ts';

export default function WorkoutScreen() {
  const c = useColors();
  const app = useAppData();
  const { loaded, active, update, discard, finish } = useActiveWorkout();
  const ask = useDialog();
  const toast = useToast();
  const now = useTicker(!!active);
  const [picker, setPicker] = useState(false);
  const [exMenu, setExMenu] = useState<number | null>(null);
  const [setMenu, setSetMenu] = useState<{ ei: number; si: number } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [summary, setSummary] = useState<{ name: string; ms: number; volume: number; prs: number; unit: string } | null>(null);

  if (!loaded) return null;
  if (!active && !summary && !finishing) return <Redirect href="/" />;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onFinish = async () => {
    if (!active) return;
    const done = active.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    if (!done) {
      const v = await ask({
        title: 'No sets completed',
        message: 'Tap ✓ on a set to log it. Discard this workout?',
        buttons: [{ label: 'Keep going', value: false }, { label: 'Discard workout', value: true, kind: 'red' }],
      });
      if (v) { await discard(); leave(); }
      return;
    }
    const undone = active.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    const ok = await ask({
      title: 'Finish workout?',
      message: undone ? `${undone} unchecked set${undone > 1 ? 's' : ''} will be dropped.` : undefined,
      buttons: [{ label: 'Finish', value: true, kind: 'green' }, { label: 'Keep going', value: false }],
    });
    if (!ok) return;
    const plan: TemplateItem[] = active.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.type !== 'warmup').length || e.sets.length }));
    const tpl = active.templateId ? app.templates.find((t) => t.id === active.templateId) : undefined;
    setFinishing(true);
    const res = await finish();
    if (!res) { setFinishing(false); return; }
    const w = res.workout;
    if (tpl) {
      const same = plan.length === tpl.items.length && plan.every((it, i) => it.exerciseId === tpl.items[i].exerciseId && it.sets === tpl.items[i].sets);
      if (!same) {
        const up = await ask({
          title: 'Update template?',
          message: `You changed the exercises or sets. Update "${tpl.name}" to match this workout?`,
          buttons: [{ label: 'Update template', value: true, kind: 'red' }, { label: 'Keep original', value: false }],
        });
        if (up) { await app.store.saveTemplate({ ...tpl, items: plan }); toast('Template updated'); }
      }
    }
    const volume = workoutVolume(w);
    setSummary({ name: w.name, ms: (w.finishedAt ?? Date.now()) - w.startedAt, volume, prs: res.prCount, unit: w.unit });
  };

  const onCancel = async () => {
    const v = await ask({
      title: 'Cancel workout?',
      message: 'Nothing from this session will be saved.',
      buttons: [{ label: 'Cancel workout', value: true, kind: 'red' }, { label: 'Keep going', value: false }],
    });
    if (v) { await discard(); leave(); }
  };

  if (!active && summary) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', paddingTop: 60, gap: 8 }}>
          <Text style={{ fontSize: 48, color: c.green }}>↗</Text>
          <Text style={{ color: c.ink, fontSize: 28, fontWeight: '800' }}>Workout complete</Text>
          <Text style={{ color: c.mute, fontSize: 16, textAlign: 'center' }}>
            {summary.name} · {duration(summary.ms)} · {Math.round(summary.volume).toLocaleString()} {summary.unit} lifted
          </Text>
          {summary.prs ? <Text style={{ color: c.green, fontWeight: '800', fontSize: 17 }}>{summary.prs} new PR{summary.prs > 1 ? 's' : ''}!</Text> : null}
          <Button kind="red" label="Done" onPress={() => router.replace('/history')} style={{ marginTop: 16, minWidth: 200 }} />
        </View>
      </Screen>
    );
  }
  if (!active) return null;

  const menuEx = exMenu != null ? active.exercises[exMenu] : null;
  const menuSet = setMenu ? active.exercises[setMenu.ei]?.sets[setMenu.si] : null;

  return (
    <Screen
      title={<Text style={{ color: c.ink, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{mmss((now - active.startedAt) / 1000)}</Text>}
      right={
        <Row gap={8}>
          <Button small label="Minimize" accessibilityLabel="Back to start screen" onPress={leave} />
          <Button small kind="green" label="Finish" onPress={() => void onFinish()} />
        </Row>
      }
      footer={<RestBar />}
    >
      <TextInput
        accessibilityLabel="Workout name"
        value={active.name}
        onChangeText={(t) => update((w) => ({ ...w, name: t }))}
        style={{ color: c.ink, fontSize: 24, fontWeight: '800', paddingVertical: 4 }}
      />
      <TextInput
        accessibilityLabel="Workout notes"
        value={active.notes}
        onChangeText={(t) => update((w) => ({ ...w, notes: t }))}
        placeholder="Notes"
        placeholderTextColor={c.mute}
        multiline
        style={{ backgroundColor: c.field, color: c.ink, borderRadius: 10, padding: 10, fontSize: 16, minHeight: 44, marginBottom: 6 }}
      />

      {active.exercises.map((e, ei) => (
        <ExerciseCard
          key={e.id}
          workout={active}
          exIndex={ei}
          onMenu={() => setExMenu(ei)}
          onSetMenu={(si) => setSetMenu({ ei, si })}
          onInfo={() => router.push(`/exercise/${e.exerciseId}`)}
        />
      ))}

      {active.exercises.length === 0 ? (
        <Text style={{ color: c.mute, textAlign: 'center', paddingVertical: 30 }}>Add an exercise to get started.</Text>
      ) : null}

      <View style={{ gap: 10, marginTop: 14 }}>
        <Button block label={<Text style={{ color: c.red, fontWeight: '700', fontSize: 16 }}>+ Add exercises</Text>} onPress={() => setPicker(true)} />
        <Button block kind="ghost" label="Cancel workout" onPress={() => void onCancel()} />
      </View>

      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onAdd={(ids) => update((w) => ({ ...w, exercises: [...w.exercises, ...ids.map((id) => ({ id: newId(), exerciseId: id, sets: [0, 1, 2].map(() => emptySet(app.isUnilateral(id))) }))] }))}
      />

      <Sheet visible={!!menuEx} onClose={() => setExMenu(null)} title={menuEx ? app.label(menuEx.exerciseId) : ''}>
        {menuEx && exMenu != null ? (
          <View>
            <PrefsEditor exerciseId={menuEx.exerciseId} />
            <View style={{ gap: 8, marginTop: 18 }}>
              <Row gap={8}>
                <Button label="Move up" style={{ flex: 1 }} disabled={exMenu === 0} onPress={() => { update((w) => moveEx(w, exMenu, -1)); setExMenu(exMenu - 1); }} />
                <Button label="Move down" style={{ flex: 1 }} disabled={exMenu === active.exercises.length - 1} onPress={() => { update((w) => moveEx(w, exMenu, 1)); setExMenu(exMenu + 1); }} />
              </Row>
              <Button block label="History & records" onPress={() => { const id = menuEx.exerciseId; setExMenu(null); router.push(`/exercise/${id}`); }} />
              <Button block kind="ghost" label="Remove exercise" onPress={() => { const i = exMenu; setExMenu(null); update((w) => ({ ...w, exercises: w.exercises.filter((_, k) => k !== i) })); }} />
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={!!menuSet} onClose={() => setSetMenu(null)} title="Set options">
        {menuSet && setMenu ? (
          <View style={{ gap: 8 }}>
            <Button
              block
              label={menuSet.type === 'warmup' ? 'Mark as working set' : 'Mark as warm-up set'}
              onPress={() => {
                const { ei, si } = setMenu;
                setSetMenu(null);
                update((w) => ({ ...w, exercises: w.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, type: s.type === 'warmup' ? 'working' : 'warmup' } : s)) })) }));
              }}
            />
            <Button
              block
              kind="ghost"
              label="Delete set"
              onPress={() => {
                const { ei, si } = setMenu;
                setSetMenu(null);
                update((w) => ({ ...w, exercises: w.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.filter((_, j) => j !== si) })) }));
              }}
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function moveEx<W extends { exercises: unknown[] }>(w: W, i: number, d: number): W {
  const j = i + d;
  if (j < 0 || j >= w.exercises.length) return w;
  const ex = [...w.exercises];
  [ex[i], ex[j]] = [ex[j], ex[i]];
  return { ...w, exercises: ex };
}
