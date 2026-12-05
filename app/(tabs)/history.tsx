import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { e1rm, effectiveReps, fmtNum, repsLabel } from '../../src/core/index.ts';
import { prCount, workoutVolume } from '../../src/ui/workoutStats.ts';
import { useAppData } from '../../src/state/AppData.tsx';
import { H2, Muted, Screen } from '../../src/ui/components.tsx';
import { duration, monthLabel, shortDate } from '../../src/ui/format.ts';
import { useColors } from '../../src/ui/theme.ts';

export default function HistoryScreen() {
  const c = useColors();
  const app = useAppData();
  if (app.ready && !app.workouts.length) {
    return (
      <Screen title="History">
        <Muted style={{ textAlign: 'center', paddingVertical: 40 }}>Finished workouts show up here.</Muted>
      </Screen>
    );
  }
  let lastMonth = '';
  return (
    <Screen title="History">
      {app.workouts.map((w) => {
        const m = monthLabel(w.startedAt);
        const header = m !== lastMonth ? <H2 key={'h' + m}>{m}</H2> : null;
        lastMonth = m;
        const prs = prCount(w);
        return (
          <View key={w.id}>
            {header}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/history/${w.id}`)}
              style={({ pressed }) => ({ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 14, marginVertical: 5, opacity: pressed ? 0.8 : 1 })}
            >
              <Text style={{ color: c.ink, fontSize: 18, fontWeight: '700' }}>{w.name}</Text>
              <Muted>
                {shortDate(w.startedAt)} · {duration((w.finishedAt ?? w.startedAt) - w.startedAt)} · {Math.round(workoutVolume(w)).toLocaleString()} {w.unit}
                {prs ? <Text style={{ color: c.green, fontWeight: '700' }}> · {prs} PR{prs > 1 ? 's' : ''}</Text> : null}
              </Muted>
              <View style={{ marginTop: 6 }}>
                {w.exercises.map((e) => {
                  const ds = e.sets.filter((s) => s.done && s.type !== 'warmup');
                  const best = ds.reduce<(typeof ds)[number] | null>((b, s) => (!b || e1rm(s.weight ?? 0, effectiveReps(s)) > e1rm(b.weight ?? 0, effectiveReps(b)) ? s : b), null);
                  return (
                    <View key={e.id} style={{ flexDirection: 'row', gap: 8 }}>
                      <Text numberOfLines={1} style={{ flex: 1, color: c.ink, fontSize: 15 }}>{ds.length} × {app.label(e.exerciseId)}</Text>
                      <Text style={{ color: c.mute, fontSize: 15, fontVariant: ['tabular-nums'] }}>
                        {best ? `${best.weight ? fmtNum(best.weight) + ' × ' : ''}${repsLabel(best)}` : ''}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Pressable>
          </View>
        );
      })}
    </Screen>
  );
}
