import { router } from 'expo-router';
import { useState } from 'react';
import type { Category } from '../../src/core/index.ts';
import { Button, Screen, Sheet } from '../../src/ui/components.tsx';
import { ExerciseList, NewExerciseForm, SearchAndFilter } from '../../src/ui/ExercisePicker.tsx';
import { useToast } from '../../src/ui/Dialog.tsx';

export default function ExercisesScreen() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<Category | 'All'>('All');
  const [creating, setCreating] = useState(false);
  return (
    <Screen title="Exercises" right={<Button small label="+ New" onPress={() => setCreating(true)} />}>
      <SearchAndFilter query={query} setQuery={setQuery} cat={cat} setCat={setCat} />
      <ExerciseList query={query} cat={cat} onPress={(id) => router.push(`/exercise/${id}`)} />
      <Sheet visible={creating} onClose={() => setCreating(false)} title="New exercise" right={<></>}>
        <NewExerciseForm onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); toast('Exercise added'); }} />
      </Sheet>
    </Screen>
  );
}
