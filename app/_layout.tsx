import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '../src/data/StoreContext.tsx';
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
      <StoreProvider>
        <AppDataProvider>
          <ActiveWorkoutProvider>
            <ToastProvider>
              <DialogProvider>
                <StatusBar style="auto" />
                <Nav />
              </DialogProvider>
            </ToastProvider>
          </ActiveWorkoutProvider>
        </AppDataProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
