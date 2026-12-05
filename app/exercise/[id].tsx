import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { EQUIPMENT_LABEL, computeRecords, convertWeight, e1rm, effectiveReps, fmtNum, fromKg, repsLabel, type ID } from '../../src/core/index.ts';
import { useAppData } from '../../src/state/AppData.tsx';
import { Button, Card, H2, Muted, Screen } from '../../src/ui/components.tsx';
import { useDialog } from '../../src/ui/Dialog.tsx';
import { shortDate } from '../../src/ui/format.ts';
import { PrefsEditor } from '../../src/ui/PrefsEditor.tsx';
import { useColors } from '../../src/ui/theme.ts';

export default function ExerciseDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: ID }>();
  const app = useAppData();
  const ask = useDialog();
  const unit = app.settings.unit;
  const def = app.exercise(id);
  const isCustom = app.customExercises.some((x) => x.id === id);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/exercises'));

  const rec = useMemo(() => computeRecords(app.workouts).get(id), [app.workouts, id]);
  const sessions = useMemo(() => {
    const out: { date: number; wid: ID; wname: string; sets: { type: string; weight: number | null; reps: number; label: string; isPR?: boolean }[]; best: number }[] = [];
    for (const w of app.workouts) {
      for (const e of w.exercises) {
        if (e.exerciseId !== id) continue;
        const sets = e.sets.filter((s) => s.done && effectiveReps(s)).map((s) => ({ type: s.type, weight: s.weight == null ? null : convertWeight(s.weight, w.unit, unit), reps: effectiveReps(s), label: repsLabel(s), isPR: s.isPR }));
        if (!sets.length) continue;
        const best = Math.max(0, ...sets.filter((s) => s.type !== 'warmup').map((s) => e1rm(s.weight ?? 0, s.reps)));
        out.push({ date: w.startedAt, wid: w.id, wname: w.name, sets, best });
      }
    }
    return out; // newest first
  }, [app.workouts, id, unit]);

  const chart = sessions.filter((s) => s.best > 0).slice(0, 20).reverse();
  const max = Math.max(1, ...chart.map((s) => s.best));
  const min = Math.min(...chart.map((s) => s.best));
  const floor = Math.max(0, min - (max - min) * 0.6 - 1);

  const removeCustom = async () => {
    const v = await ask({
      title: 'Delete exercise?',
      message: 'It will be removed from the list. Logged workouts keep it.',
      buttons: [{ label: 'Delete', value: true, kind: 'red' }, { label: 'Cancel', value: false }],
    });
    if (!v) return;
    await app.store.deleteCustomExercise(id);
    back();
  };

  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 12, padding: 10 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.ink, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </View>
  );

  return (
    <Screen title={<Text style={{ color: c.ink, fontSize: 24, fontWeight: '800' }}>{app.label(id)}</Text>} right={<Button small label="Back" onPress={back} />}>
      <Muted>{def.category} · {EQUIPMENT_LABEL[def.equipment]}{app.isUnilateral(id) ? ' · each side' : ''}{isCustom ? ' · custom' : ''}</Muted>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {stat(rec?.bestE1rm ? `${Math.round(fromKg(rec.bestE1rm.e1rmKg, unit))} ${unit}` : '—', 'Est. 1-rep max')}
        {stat(rec?.heaviest ? `${fmtNum(convertWeight(fromKg(rec.heaviest.weightKg, unit), unit, unit))} × ${rec.heaviest.reps}` : '—', 'Heaviest set')}
        {stat(String(rec?.sessions ?? 0), 'Sessions')}
      </View>

      {chart.length > 1 ? (
        <View style={{ marginTop: 12 }}>
          <View style={{ height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 4, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 12, padding: 10 }}>
            {chart.map((s) => (
              <View key={s.wid} style={{ flex: 1, height: `${Math.max(6, ((s.best - floor) / (max - floor)) * 100)}%`, backgroundColor: c.green, borderRadius: 4, opacity: 0.85 }} />
            ))}
          </View>
          <Muted style={{ fontSize: 12, marginTop: 4 }}>
            Best estimated 1-rep max per session, {shortDate(chart[0].date)} → {shortDate(chart[chart.length - 1].date)} ({Math.round(min)}–{Math.round(max)} {unit})
          </Muted>
        </View>
      ) : null}

      <PrefsEditor exerciseId={id} />

      <H2>History</H2>
      {sessions.length === 0 ? <Muted>No sets logged yet.</Muted> : null}
      {sessions.slice(0, 15).map((s) => {
        let n = 0;
        return (
          <Card key={s.wid}>
            <View style={{ flexDirection: 'row', marginBottom: 2 }}>
              <Text style={{ flex: 1, color: c.ink, fontWeight: '700' }}>{shortDate(s.date)}</Text>
              <Muted numberOfLines={1}>{s.wname}</Muted>
            </View>
            {s.sets.map((x, k) => (
              <View key={k} style={{ flexDirection: 'row', gap: 10, paddingVertical: 2 }}>
                <Text style={{ width: 22, color: x.type === 'warmup' ? c.warm : c.mute, fontWeight: '800' }}>{x.type === 'warmup' ? 'W' : ++n}</Text>
                <Text style={{ color: c.ink, fontVariant: ['tabular-nums'] }}>{x.weight != null ? `${fmtNum(x.weight)} ${unit} × ` : ''}{x.label}</Text>
                {x.isPR ? <Text style={{ color: c.green, fontWeight: '800', fontSize: 12 }}>PR</Text> : null}
                <Text style={{ marginLeft: 'auto', color: c.mute, fontSize: 13 }}>{x.weight ? `1RM ${Math.round(e1rm(x.weight, x.reps))}` : ''}</Text>
              </View>
            ))}
          </Card>
        );
      })}
      {isCustom ? <Button block kind="ghost" label="Delete custom exercise" onPress={() => void removeCustom()} style={{ marginTop: 10 }} /> : null}
    </Screen>
  );
}
