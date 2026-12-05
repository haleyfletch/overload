import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { newSyncable, type Template } from '../../src/core/index.ts';
import { useAppData } from '../../src/state/AppData.tsx';
import { Button, Field, Label, Muted, Row, Screen, Stepper } from '../../src/ui/components.tsx';
import { useDialog, useToast } from '../../src/ui/Dialog.tsx';
import { ExercisePicker } from '../../src/ui/ExercisePicker.tsx';
import { useColors } from '../../src/ui/theme.ts';

/** Create or edit a template. `/template/new?from=<workoutId>` pre-fills from a past workout. */
export default function TemplateEditor() {
  const c = useColors();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const app = useAppData();
  const ask = useDialog();
  const toast = useToast();
  const isNew = id === 'new';
  const [t, setT] = useState<Template | null>(null);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (t || !app.ready) return;
    if (!isNew) {
      const found = app.templates.find((x) => x.id === id);
      if (found) setT(found);
      return;
    }
    const src = from ? app.workouts.find((w) => w.id === from) : undefined;
    setT({
      ...newSyncable(),
      name: src?.name ?? '',
      items: src ? src.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.type !== 'warmup').length || e.sets.length })) : [],
    });
  }, [app.ready, app.templates, app.workouts, from, id, isNew, t]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!t) {
    return (
      <Screen title="Template" right={<Button small label="Close" onPress={close} />}>
        <Muted>{app.ready ? 'This template no longer exists.' : 'Loading…'}</Muted>
      </Screen>
    );
  }

  const setItems = (fn: (items: Template['items']) => Template['items']) => setT({ ...t, items: fn(t.items) });

  const save = async () => {
    await app.store.saveTemplate({ ...t, name: t.name.trim() || 'My template' });
    toast('Template saved');
    close();
  };

  const remove = async () => {
    const v = await ask({
      title: 'Delete template?',
      message: `"${t.name}" will be removed. Past workouts stay in History.`,
      buttons: [{ label: 'Delete', value: true, kind: 'red' }, { label: 'Cancel', value: false }],
    });
    if (!v) return;
    await app.store.deleteTemplate(t.id);
    close();
  };

  return (
    <Screen
      title={isNew ? 'New template' : 'Edit template'}
      right={
        <Row gap={8}>
          <Button small label="Cancel" onPress={close} />
          <Button small kind="red" label="Save" onPress={() => void save()} />
        </Row>
      }
    >
      <Label>Name</Label>
      <Field value={t.name} onChangeText={(name) => setT({ ...t, name })} placeholder="Push day" />

      <View style={{ marginTop: 12 }}>
        {t.items.map((it, i) => (
          <View key={`${it.exerciseId}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.ink, fontWeight: '600', fontSize: 16 }}>{app.label(it.exerciseId)}</Text>
              <Muted style={{ fontSize: 13 }}>{app.prefsFor(it.exerciseId).repMin}–{app.prefsFor(it.exerciseId).repMax} reps{app.isUnilateral(it.exerciseId) ? ' per side' : ''}</Muted>
            </View>
            <Stepper value={it.sets} min={1} max={12} accessibilityLabel="Sets" onChange={(v) => setItems((L) => L.map((x, k) => (k === i ? { ...x, sets: v } : x)))} />
            <IconBtn label="↑" a11y="Move up" disabled={i === 0} onPress={() => setItems((L) => { const n = [...L]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })} />
            <IconBtn label="✕" a11y="Remove" danger onPress={() => setItems((L) => L.filter((_, k) => k !== i))} />
          </View>
        ))}
        {t.items.length === 0 ? <Muted style={{ textAlign: 'center', paddingVertical: 24 }}>No exercises yet.</Muted> : null}
      </View>

      <Button block label={<Text style={{ color: c.red, fontWeight: '700', fontSize: 16 }}>+ Add exercises</Text>} onPress={() => setPicker(true)} style={{ marginTop: 12 }} />
      {!isNew ? <Button block kind="ghost" label="Delete template" onPress={() => void remove()} style={{ marginTop: 8 }} /> : null}

      <ExercisePicker visible={picker} onClose={() => setPicker(false)} onAdd={(ids) => setItems((L) => [...L, ...ids.map((exerciseId) => ({ exerciseId, sets: 3 }))])} />
    </Screen>
  );
}

function IconBtn({ label, a11y, onPress, disabled, danger }: { label: string; a11y: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: c.field, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Text style={{ color: danger ? c.red : c.ink, fontWeight: '800', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}
