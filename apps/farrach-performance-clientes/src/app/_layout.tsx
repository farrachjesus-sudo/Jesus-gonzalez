import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, colors, useAuth } from '@farrach/shared';
import { supabase } from '@/lib/supabase';
import { MusicProvider } from '@/lib/music';
import { ConfigMissing } from '@/components/ConfigMissing';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  if (!supabase) {
    SplashScreen.hideAsync().catch(() => {});
    return <SafeAreaProvider><StatusBar style="light" /><ConfigMissing /></SafeAreaProvider>;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider
        client={supabase}
        requiredRole="client"
        deniedMessage="Esta cuenta no puede usar la app de clientes. Si eres el entrenador, utiliza FARRACH PERFORMANCE ADMIN."
      >
        <MusicProvider>
          <Navigation />
        </MusicProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const { session, loading } = useAuth();
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);
  if (loading) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.black }, animation: 'fade' }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}
