import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, colors, useAuth } from '@farrach/shared';
import { supabase } from '@/lib/supabase';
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
      {/* Solo cuentas con rol admin: cualquier otra se desconecta al instante */}
      <AuthProvider client={supabase} requiredRole="admin" deniedMessage="Acceso denegado. Esta aplicación es exclusiva del administrador de FARRACH PERFORMANCE.">
        <Navigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const { session, loading } = useAuth();
  useEffect(() => { if (!loading) SplashScreen.hideAsync().catch(() => {}); }, [loading]);
  if (loading) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.black }, animation: 'fade' }}>
      <Stack.Protected guard={!session}><Stack.Screen name="(auth)" /></Stack.Protected>
      <Stack.Protected guard={!!session}><Stack.Screen name="(app)" /></Stack.Protected>
    </Stack>
  );
}
