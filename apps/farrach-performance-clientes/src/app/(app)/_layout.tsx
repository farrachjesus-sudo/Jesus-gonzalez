import { useEffect, useMemo } from 'react';
import { Stack } from 'expo-router';
import { ErrorBanner, Loading, Screen, Button, colors, useLoader, useRealtime, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { ClientContext } from '@/lib/clientContext';
import { registerForPush } from '@/lib/push';

export default function AppLayout() {
  const api = useApi();
  const { client: db, userId, signOut } = useSessionUser();
  const state = useLoader(async () => {
    const [client, settings] = await Promise.all([api.me(), api.settings()]);
    return { client, settings };
  }, [userId]);
  const active = state.data?.client?.status === 'activa';

  // Se activa automáticamente cuando el entrenador confirma la inscripción
  useRealtime(db, 'me', [{ table: 'clients', filter: `id=eq.${userId}` }, { table: 'registration_requests', filter: `user_id=eq.${userId}` }], state.reload);

  useEffect(() => {
    if (!active) return;
    registerForPush().then((t) => (t ? api.savePushToken(t) : undefined)).catch(() => {});
  }, [active, api]);

  const ctx = useMemo(() => ({
    client: state.data?.client ?? null, settings: state.data?.settings ?? null, reload: state.reload,
  }), [state.data, state.reload]);

  if (state.loading) return <Loading />;
  if (state.error && !state.data) {
    return (
      <Screen>
        <ErrorBanner message={state.error} onRetry={state.refresh} />
        <Button title="CERRAR SESIÓN" variant="ghost" onPress={signOut} />
      </Screen>
    );
  }

  return (
    <ClientContext.Provider value={ctx}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.black } }}>
        <Stack.Protected guard={!active}>
          <Stack.Screen name="pendiente" />
        </Stack.Protected>
        <Stack.Protected guard={active}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="rutina/[id]" />
          <Stack.Screen name="entrenar/[id]" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="ejercicio/[id]" />
          <Stack.Screen name="categoria/[cat]" />
          <Stack.Screen name="notificaciones" />
          <Stack.Screen name="musica" />
          <Stack.Screen name="progreso-nuevo" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Screen name="perfil" />
        <Stack.Screen name="nueva-solicitud" />
        <Stack.Screen name="eliminar-cuenta" />
      </Stack>
    </ClientContext.Provider>
  );
}
