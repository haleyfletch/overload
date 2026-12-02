import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AccountGate } from '../src/auth/AccountGate.tsx';
import { AppDataProvider } from '../src/state/AppData.tsx';
import { ActiveWorkoutProvider } from '../src/state/ActiveWorkout.tsx';
import { DialogProvider, ToastProvider } from '../src/ui/Dialog.tsx';
import { useColors } from '../src/ui/theme.ts';

function Nav() {
  const c = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="workout" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen name="template/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="history/[id]" />
      <Stack.Screen name="exercise/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <DialogProvider>
          <StatusBar style="auto" />
          {/* AccountGate picks where data lives (this device, or the signed-in account) and shows sign-in when needed. */}
          <AccountGate>
            <AppDataProvider>
              <ActiveWorkoutProvider>
                <Nav />
              </ActiveWorkoutProvider>
            </AppDataProvider>
          </AccountGate>
        </DialogProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
