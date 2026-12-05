/**
 * One exercise inside the active workout: header, the "next" suggestion line and the set table.
 * Empty weight/reps boxes show the suggested values as green placeholders; tapping ✓ with
 * empty boxes logs the suggestion. Tapping the Previous cell switches between the two options.
 */
import { memo, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { fmtNum, suggestForActiveSet, type PastSet, type Workout, type WorkoutSet } from '../core/index.ts';
import { useAppData } from '../state/AppData.tsx';
import { emptySet, useActiveWorkout } from '../state/ActiveWorkout.tsx';
import { unlockAudio } from './beep.ts';
import { Card } from './components.tsx';
import { mmss, parseNum } from './format.ts';
import { useColors, type Colors } from './theme.ts';

interface Props {
  workout: Workout;
  exIndex: number;
  onMenu: () => void;
  onSetMenu: (setIndex: number) => void;
  onInfo: () => void;
}

export function ExerciseCard({ workout, exIndex, onMenu, onSetMenu, onInfo }: Props) {
  const c = useColors();
  const app = useAppData();
  const { update, startRest } = useActiveWorkout();
  const ex = workout.exercises[exIndex];
  const def = app.exercise(ex.exerciseId);
  const p = app.prefsFor(ex.exerciseId);
  const unit = app.settings.unit;
  const uni = app.isUnilateral(ex.exerciseId);

  const sugg = ex.sets.map((_, si) =>
    suggestForActiveSet({ active: workout, exIndex, setIndex: si, finished: app.workouts, prefs: app.prefs, settings: app.settings, bodyweight: def.equipment === 'bodyweight' }),
  );
  const firstOpen = ex.sets.findIndex((s) => !s.done && s.type !== 'warmup');
  const next = firstOpen >= 0 ? sugg[firstOpen] : null;

  const setSet = (si: number, patch: Partial<WorkoutSet>) =>
    update((w) => ({
      ...w,
      exercises: w.exercises.map((e, i) => (i !== exIndex ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) })),
    }));

  const onCheck = (si: number) => {
    unlockAudio();
    const s = ex.sets[si];
    if (s.done) { setSet(si, { done: false }); return; }
    const o = sugg[si]?.chosen ?? null;
    const weight = s.weight ?? o?.weight ?? null;
    const reps = s.reps ?? o?.reps ?? null;
    if (!reps) return; // nothing to log yet
    if (uni) {
      const right = s.repsRight ?? o?.reps ?? null;
      if (!right) return;
      setSet(si, { weight, reps, repsRight: right, done: true });
    } else {
      setSet(si, { weight, reps, done: true });
    }
    startRest(s.type === 'warmup' ? Math.min(60, p.restSec) : p.restSec);
  };

  const onSwap = (si: number) => {
    const g = sugg[si];
    if (!g || g.options.length < 2 || ex.sets[si].done) return;
    setSet(si, { suggestionIndex: ((ex.sets[si].suggestionIndex ?? 0) + 1) % g.options.length });
  };

  let working = 0;
  return (
    <Card style={{ paddingHorizontal: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
        <Pressable accessibilityRole="button" onPress={onInfo} style={{ flex: 1, minHeight: 36, justifyContent: 'center' }}>
          <Text style={{ color: c.red, fontSize: 18, fontWeight: '700' }}>{app.label(ex.exerciseId)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Exercise options" onPress={onMenu} style={{ width: 44, height: 36, borderRadius: 10, backgroundColor: c.field, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.ink, fontWeight: '800', letterSpacing: 1 }}>•••</Text>
        </Pressable>
      </View>
      <Text style={{ color: c.mute, fontSize: 13, paddingHorizontal: 4, paddingBottom: 6 }}>
        {p.repMin}–{p.repMax} reps{uni ? ' per side' : ''} · {p.restSec ? mmss(p.restSec) + ' rest' : 'no rest timer'}
      </Text>
      {next?.chosen ? (
        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 4, paddingBottom: 8 }}>
          <Text style={{ color: c.green, fontWeight: '800' }}>↗</Text>
          <Text style={{ color: c.green, fontSize: 13, flex: 1, lineHeight: 18 }}>
            <Text style={{ fontWeight: '800' }}>
              Next: {next.chosen.weight != null ? `${fmtNum(next.chosen.weight)} ${unit} × ` : ''}{next.chosen.reps}{uni ? ' per side' : ''}.{' '}
            </Text>
            {next.chosen.why}
            {uni ? sideNote(next.previous) : ''}
            {next.options.length > 1 ? ' Tap Previous to switch options.' : ''}
          </Text>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', paddingVertical: 2 }}>
        <HeaderCell c={c} w={42} label="Set" />
        <HeaderCell c={c} flex={1.25} label="Previous" />
        <HeaderCell c={c} flex={1} label={unit} />
        {uni ? (
          <>
            <HeaderCell c={c} flex={0.75} label="L" />
            <HeaderCell c={c} flex={0.75} label="R" />
          </>
        ) : (
          <HeaderCell c={c} flex={1} label="Reps" />
        )}
        <HeaderCell c={c} w={48} label="✓" />
      </View>
      {ex.sets.map((s, si) => {
        const label = s.type === 'warmup' ? 'W' : String(++working);
        const g = sugg[si];
        return (
          <SetRow
            key={s.id}
            c={c}
            set={s}
            label={label}
            previous={g?.previous ? `${g.previous.weight != null ? fmtNum(g.previous.weight) : 'BW'} × ${g.previous.sides ? g.previous.sides.join('/') : g.previous.reps}` : '—'}
            uni={uni}
            tag={!s.done && g?.chosen ? g.chosen.tag : ''}
            canSwap={!s.done && !!g && g.options.length > 1}
            phWeight={g?.chosen?.weight != null ? fmtNum(g.chosen.weight) : ''}
            phReps={g?.chosen ? String(g.chosen.reps) : ''}
            onWeight={(v) => setSet(si, { weight: v })}
            onReps={(v) => setSet(si, { reps: v })}
            onRepsRight={(v) => setSet(si, { repsRight: v })}
            onCheck={() => onCheck(si)}
            onSwap={() => onSwap(si)}
            onSetMenu={() => onSetMenu(si)}
          />
        );
      })}
      <Pressable
        accessibilityRole="button"
        onPress={() => update((w) => ({ ...w, exercises: w.exercises.map((e, i) => (i === exIndex ? { ...e, sets: [...e.sets, emptySet(uni)] } : e)) }))}
        style={{ minHeight: 40, borderRadius: 10, backgroundColor: c.field, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}
      >
        <Text style={{ color: c.ink, fontWeight: '600' }}>+ Add set</Text>
      </Pressable>
    </Card>
  );
}

/** "Right side was 1 rep behind." when last time's sides differed. */
function sideNote(prev: PastSet | null): string {
  if (!prev?.sides) return '';
  const [l, r] = prev.sides;
  if (l === r) return '';
  const d = Math.abs(l - r);
  return ` ${l < r ? 'Left' : 'Right'} side was ${d} rep${d > 1 ? 's' : ''} behind last time.`;
}

function HeaderCell({ c, label, w, flex }: { c: Colors; label: string; w?: number; flex?: number }) {
  return <Text style={{ width: w, flex, textAlign: 'center', color: c.mute, fontSize: 13, fontWeight: '600' }}>{label}</Text>;
}

const SetRow = memo(function SetRow(props: {
  c: Colors;
  set: WorkoutSet;
  label: string;
  previous: string;
  tag: string;
  canSwap: boolean;
  phWeight: string;
  phReps: string;
  onWeight: (v: number | null) => void;
  onReps: (v: number | null) => void;
  onRepsRight: (v: number | null) => void;
  uni: boolean;
  onCheck: () => void;
  onSwap: () => void;
  onSetMenu: () => void;
}) {
  const { c, set } = props;
  const [wText, setW] = useState(set.weight == null ? '' : fmtNum(set.weight));
  const [rText, setR] = useState(set.reps == null ? '' : String(set.reps));
  const [rrText, setRR] = useState(set.repsRight == null ? '' : String(set.repsRight));
  // Keep the text in sync when the model changes from outside (e.g. ✓ filled in the suggestion).
  useEffect(() => { if (parseNum(wText) !== set.weight) setW(set.weight == null ? '' : fmtNum(set.weight)); }, [set.weight]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (parseNum(rText, true) !== set.reps) setR(set.reps == null ? '' : String(set.reps)); }, [set.reps]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (parseNum(rrText, true) !== (set.repsRight ?? null)) setRR(set.repsRight == null ? '' : String(set.repsRight)); }, [set.repsRight]); // eslint-disable-line react-hooks/exhaustive-deps

  const bg = set.done ? c.done : 'transparent';
  const cell = { height: 38, borderRadius: 9, backgroundColor: set.done ? 'transparent' : c.field, color: c.ink, textAlign: 'center' as const, fontSize: 18, fontWeight: '700' as const, marginHorizontal: 3, paddingHorizontal: 2 };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: bg, borderRadius: 10, paddingVertical: 3, marginVertical: 1 }}>
      <View style={{ width: 42, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Set ${props.label} options`} onPress={props.onSetMenu} style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: c.field, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: set.type === 'warmup' ? c.warm : c.ink, fontWeight: '800' }}>{props.label}</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Previous ${props.previous}${props.tag ? `, suggestion ${props.tag}` : ''}`}
        disabled={!props.canSwap}
        onPress={props.onSwap}
        style={{ flex: 1.25, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: c.mute, fontSize: 14, fontVariant: ['tabular-nums'] }}>{props.previous}</Text>
        {props.tag ? <Text numberOfLines={1} style={{ color: c.green, fontSize: 12, fontWeight: '700' }}>{props.tag}{props.canSwap ? ' ⇄' : ''}</Text> : null}
      </Pressable>
      <TextInput
        accessibilityLabel="Weight"
        value={wText}
        placeholder={props.phWeight}
        placeholderTextColor={c.green}
        keyboardType="decimal-pad"
        selectTextOnFocus
        onChangeText={(t) => { setW(t); props.onWeight(parseNum(t)); }}
        style={[cell, { flex: 1, minWidth: 0 }]}
      />
      <TextInput
        accessibilityLabel={props.uni ? 'Left reps' : 'Reps'}
        value={rText}
        placeholder={props.phReps}
        placeholderTextColor={c.green}
        keyboardType="number-pad"
        selectTextOnFocus
        onChangeText={(t) => { setR(t); props.onReps(parseNum(t, true)); }}
        style={[cell, { flex: props.uni ? 0.75 : 1, minWidth: 0 }]}
      />
      {props.uni ? (
        <TextInput
          accessibilityLabel="Right reps"
          value={rrText}
          placeholder={props.phReps}
          placeholderTextColor={c.green}
          keyboardType="number-pad"
          selectTextOnFocus
          onChangeText={(t) => { setRR(t); props.onRepsRight(parseNum(t, true)); }}
          style={[cell, { flex: 0.75, minWidth: 0 }]}
        />
      ) : null}
      <View style={{ width: 48, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: set.done }}
          accessibilityLabel="Complete set"
          onPress={props.onCheck}
          style={{ width: 42, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: set.done ? c.green : c.field }}
        >
          <Text style={{ color: set.done ? '#fff' : c.mute, fontSize: 18, fontWeight: '900' }}>✓</Text>
        </Pressable>
      </View>
    </View>
  );
});
