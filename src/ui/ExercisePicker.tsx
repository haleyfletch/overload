import { useMemo, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { CATEGORIES, EQUIPMENT_LABEL, exerciseLabel, newSyncable, type Category, type Equipment, type ID } from '../core/index.ts';
import { useAppData } from '../state/AppData.tsx';
import { Body, Button, Chips, Field, Label, Muted, Pill, Sheet } from './components.tsx';
import { useColors } from './theme.ts';

type CatFilter = Category | 'All';

/** Filterable exercise list. With `selected`, rows toggle selection; otherwise `onPick` fires per row. */
export function ExerciseList({ query, cat, selected, onPress }: {
  query: string;
  cat: CatFilter;
  selected?: ID[];
  onPress: (id: ID) => void;
}) {
  const c = useColors();
  const { allExercises, workouts } = useAppData();
  const counts = useMemo(() => {
    const m = new Map<ID, number>();
    for (const w of workouts) for (const e of w.exercises) m.set(e.exerciseId, (m.get(e.exerciseId) ?? 0) + 1);
    return m;
  }, [workouts]);
  const q = query.trim().toLowerCase();
  const list = allExercises.filter((x) => (cat === 'All' || x.category === cat) && (!q || exerciseLabel(x).toLowerCase().includes(q)));
  if (!list.length) return <Muted style={{ textAlign: 'center', padding: 30 }}>No matching exercises.</Muted>;
  return (
    <View>
      {CATEGORIES.map((category) => {
        const group = list.filter((x) => x.category === category);
        if (!group.length) return null;
        return (
          <View key={category}>
            <Text style={{ color: c.mute, fontWeight: '800', fontSize: 15, marginTop: 14, marginBottom: 2 }}>{category}</Text>
            {group.map((x) => {
              const on = selected?.includes(x.id) ?? false;
              const n = counts.get(x.id);
              return (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityState={selected ? { selected: on } : undefined}
                  onPress={() => onPress(x.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingVertical: 8, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: on ? c.greenBg : 'transparent', borderRadius: on ? 8 : 0 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.ink, fontWeight: '600', fontSize: 16 }}>{exerciseLabel(x)}</Text>
                    <Muted style={{ fontSize: 13 }}>{x.category}{x.unilateral ? ' · each side' : ''}{n ? ` · done ${n}×` : ''}{'ownerId' in x ? ' · custom' : ''}</Muted>
                  </View>
                  {on ? <Pill tone="green">Added</Pill> : null}
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

export function SearchAndFilter({ query, setQuery, cat, setCat }: { query: string; setQuery: (q: string) => void; cat: CatFilter; setCat: (c: CatFilter) => void }) {
  return (
    <View>
      <Field value={query} onChangeText={setQuery} placeholder="Search exercises" autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
      <Chips<CatFilter> value={cat} onChange={setCat} options={[{ label: 'All', value: 'All' }, ...CATEGORIES.map((x) => ({ label: x, value: x }))]} />
    </View>
  );
}

/** Form for a custom exercise. Calls onSaved with the new id. */
export function NewExerciseForm({ onSaved, onCancel }: { onSaved: (id: ID) => void; onCancel: () => void }) {
  const { store } = useAppData();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('Chest');
  const [equipment, setEquipment] = useState<Equipment>('dumbbell');
  const [unilateral, setUnilateral] = useState(false);
  const save = async () => {
    const n = name.trim();
    if (!n) return;
    const s = newSyncable();
    const id = 'c-' + s.id;
    await store.saveCustomExercise({ ...s, id, name: n, category, equipment, ...(unilateral ? { unilateral: true } : {}) });
    onSaved(id);
  };
  return (
    <View>
      <Label>Name</Label>
      <Field value={name} onChangeText={setName} placeholder="Cable Y-Raise" autoFocus />
      <Label>Body part</Label>
      <Chips<Category> value={category} onChange={setCategory} options={CATEGORIES.map((x) => ({ label: x, value: x }))} />
      <Label>Equipment</Label>
      <Chips<Equipment> value={equipment} onChange={setEquipment} options={(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((k) => ({ label: EQUIPMENT_LABEL[k], value: k }))} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
        <View style={{ flex: 1 }}>
          <Body>Single leg / single arm</Body>
          <Muted style={{ fontSize: 13 }}>Log left and right reps separately.</Muted>
        </View>
        <Switch accessibilityLabel="Single leg or single arm" value={unilateral} onValueChange={setUnilateral} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Button label="Cancel" onPress={onCancel} style={{ flex: 1 }} />
        <Button label="Save exercise" kind="red" disabled={!name.trim()} onPress={save} style={{ flex: 2 }} />
      </View>
    </View>
  );
}

/** Bottom sheet to pick one or more exercises. */
export function ExercisePicker({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (ids: ID[]) => void }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<CatFilter>('All');
  const [sel, setSel] = useState<ID[]>([]);
  const [creating, setCreating] = useState(false);
  const close = () => { setSel([]); setCreating(false); onClose(); };
  const toggle = (id: ID) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={creating ? 'New exercise' : 'Add exercises'}
      right={creating ? <View /> : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small label="Cancel" onPress={close} />
          <Button small kind="red" label={sel.length ? `Add (${sel.length})` : 'Add'} disabled={!sel.length} onPress={() => { onAdd(sel); close(); }} />
        </View>
      )}
    >
      {creating ? (
        <NewExerciseForm onCancel={() => setCreating(false)} onSaved={(id) => { setSel((s) => [...s, id]); setCreating(false); }} />
      ) : (
        <>
          <SearchAndFilter query={query} setQuery={setQuery} cat={cat} setCat={setCat} />
          <Button small label="+ New custom exercise" onPress={() => setCreating(true)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
          <ExerciseList query={query} cat={cat} selected={sel} onPress={toggle} />
        </>
      )}
    </Sheet>
  );
}

