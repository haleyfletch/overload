import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { fmtNum, importV1, isV1Backup, type Snapshot, type Unit } from '../../src/core/index.ts';
import { useAccount } from '../../src/auth/AccountGate.tsx';
import { useAppData } from '../../src/state/AppData.tsx';
import { Body, Button, Card, Chips, Field, H2, Label, Muted, Row, Screen, Segmented, Stepper } from '../../src/ui/components.tsx';
import { useDialog, useToast } from '../../src/ui/Dialog.tsx';
import { mmss } from '../../src/ui/format.ts';
import { useColors } from '../../src/ui/theme.ts';

const RESTS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

function parseBackup(text: string): Snapshot | null {
  try {
    const o: unknown = JSON.parse(text.trim());
    if (isV1Backup(o)) return importV1(o);
    if (o && typeof o === 'object' && (o as Snapshot).format === 'overload-snapshot') return o as Snapshot;
  } catch {
    /* not JSON */
  }
  return null;
}

export default function SettingsScreen() {
  const c = useColors();
  const app = useAppData();
  const s = app.settings;
  const ask = useDialog();
  const toast = useToast();
  const account = useAccount();
  const [restore, setRestore] = useState('');
  const incKey = s.unit === 'kg' ? 'incrementKg' : 'incrementLb';

  const copyBackup = async () => {
    const snap = await app.store.exportSnapshot();
    const text = JSON.stringify(snap);
    try {
      await Clipboard.setStringAsync(text);
      toast('Backup copied. Paste it into Notes to keep it.');
    } catch {
      setRestore(text);
      toast('Copy the text in the box below.');
    }
  };

  const doRestore = async () => {
    const snap = parseBackup(restore);
    if (!snap) { toast('That doesn’t look like an Overload backup'); return; }
    const ok = await ask({
      title: 'Restore backup?',
      message: `${snap.workouts.length} workouts and ${snap.templates.length} templates will be added. Settings are replaced.`,
      buttons: [{ label: 'Restore', value: true, kind: 'red' }, { label: 'Cancel', value: false }],
    });
    if (!ok) return;
    await app.store.importSnapshot(snap);
    setRestore('');
    toast('Backup restored');
  };

  return (
    <Screen title="Settings">
      {account.mode === 'account' ? (
        <>
          <H2 style={{ marginTop: 4 }}>Account</H2>
          <Card>
            <Body>{account.email ?? 'Signed in'}</Body>
            <Muted>
              {account.sync === 'saved' ? 'All changes saved to your account' : account.sync === 'saving' ? 'Saving…' : 'Can’t reach the server. Retrying, keep the app open.'}
            </Muted>
            <Button
              small
              label="Sign out"
              style={{ alignSelf: 'flex-start', marginTop: 10 }}
              onPress={async () => {
                const ok = await ask({ title: 'Sign out?', message: 'Your workouts stay in your account. Sign in again to see them.', buttons: [{ label: 'Sign out', value: true, kind: 'red' }, { label: 'Cancel', value: false }] });
                if (ok) await account.signOut();
              }}
            />
          </Card>
        </>
      ) : null}
      <H2 style={{ marginTop: account.mode === 'account' ? 22 : 4 }}>Units & progression</H2>
      <Card>
        <Row>
          <Body style={{ flex: 1 }}>Weight unit</Body>
          <Segmented<Unit> value={s.unit} onChange={(unit) => void app.updateSettings({ unit })} options={[{ label: 'lb', value: 'lb' }, { label: 'kg', value: 'kg' }]} />
        </Row>
        <Label>Default rep range for new exercises</Label>
        <Row gap={10} style={{ flexWrap: 'wrap' }}>
          <Stepper value={s.defaultRepMin} min={1} max={50} onChange={(v) => void app.updateSettings({ defaultRepMin: v, defaultRepMax: Math.max(v, s.defaultRepMax) })} />
          <Muted>to</Muted>
          <Stepper value={s.defaultRepMax} min={1} max={50} onChange={(v) => void app.updateSettings({ defaultRepMax: v, defaultRepMin: Math.min(v, s.defaultRepMin) })} />
        </Row>
        <Label>Smallest weight jump ({s.unit})</Label>
        <Stepper value={s[incKey]} min={s.unit === 'kg' ? 0.5 : 1} max={50} step={s.unit === 'kg' ? 1.25 : 2.5} format={fmtNum} onChange={(v) => void app.updateSettings(s.unit === 'kg' ? { incrementKg: v } : { incrementLb: v })} />
        <Label>Reps to add per step</Label>
        <Segmented<number> value={s.repStep} onChange={(repStep) => void app.updateSettings({ repStep })} options={[{ label: '+1', value: 1 }, { label: '+2', value: 2 }]} />
        <Label>Default rest timer</Label>
        <Chips<string> value={String(s.defaultRestSec)} onChange={(v) => void app.updateSettings({ defaultRestSec: Number(v) })} options={RESTS.map((r) => ({ label: mmss(r), value: String(r) }))} />
        <Row style={{ marginTop: 12 }}>
          <Body style={{ flex: 1 }}>Beep when rest ends</Body>
          <Switch value={s.restSound} onValueChange={(restSound) => void app.updateSettings({ restSound })} />
        </Row>
      </Card>

      <H2>How suggestions work</H2>
      <Card>
        <Muted>
          Each exercise has a rep range (tap ••• on an exercise to change it). Suggestions use double progression: keep the weight and add a rep each
          session until you reach the top of the range, then add about 5% weight at the reps your estimated 1-rep max predicts. Beat the range by 2+
          reps and the jump is about 10%. Fall below the range two sessions in a row and it suggests dropping about 10%. This follows the ACSM guideline
          of adding 2–10% load once you can do 1–2 reps beyond your target.{'\n\n'}Tap the Previous column to switch between options. Leave a box empty and tap ✓ to log the suggestion.
        </Muted>
      </Card>

      <H2>Backup</H2>
      <Card>
        <Muted>Copy all your data as text to keep somewhere safe, or paste a backup to restore it. Backups from the first version of Overload work too.</Muted>
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <Button small label="Copy backup" onPress={() => void copyBackup()} />
          <Button small kind="red" label="Restore" disabled={!restore.trim()} onPress={() => void doRestore()} />
        </Row>
        <Field value={restore} onChangeText={setRestore} placeholder="Paste a backup here, then tap Restore" multiline style={{ marginTop: 10, minHeight: 80, paddingTop: 10, textAlignVertical: 'top' }} />
      </Card>

      <H2>Add to your iPhone</H2>
      <Card>
        <Muted>In Safari, tap Share, then Add to Home Screen. {account.mode === 'account' ? 'Your workouts are saved to your account.' : 'Your workouts are saved on this device.'}</Muted>
      </Card>
      <View style={{ height: 20 }} />
      <Text style={{ color: c.mute, fontSize: 12, textAlign: 'center' }}>Overload</Text>
    </Screen>
  );
}
