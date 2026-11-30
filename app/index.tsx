/**
 * Placeholder home screen: proves the app builds and the storage layer works end to end.
 * The real screens (workout, history, exercises, settings) are the next milestone.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BUILT_IN_EXERCISES, newSyncable } from '../src/core/index.ts';
import { useStore, useStoreQuery } from '../src/data/StoreContext.tsx';

export default function Home() {
  const store = useStore();
  const { data: workouts } = useStoreQuery((s) => s.listWorkouts(), ['workouts']);
  const { data: templates } = useStoreQuery((s) => s.listTemplates(), ['templates']);

  const addSample = () =>
    store.saveTemplate({ ...newSyncable(), name: `Template ${(templates?.length ?? 0) + 1}`, items: [{ exerciseId: 'b-squat-barbell', sets: 3 }] });

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Overload</Text>
      <Text style={styles.body}>
        {BUILT_IN_EXERCISES.length} exercises · {templates?.length ?? '…'} templates · {workouts?.length ?? '…'} workouts saved on this device
      </Text>
      <Pressable style={styles.btn} onPress={addSample} accessibilityRole="button">
        <Text style={styles.btnText}>Add a test template</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 24, paddingTop: 64, gap: 16, backgroundColor: '#efefeb' },
  title: { fontSize: 36, fontWeight: '700', color: '#151515' },
  body: { fontSize: 16, color: '#151515' },
  btn: { backgroundColor: '#e5383b', borderRadius: 12, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, alignSelf: 'flex-start' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
