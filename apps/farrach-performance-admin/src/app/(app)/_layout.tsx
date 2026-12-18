import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { colors } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { registerForPush } from '@/lib/push';

export default function AppLayout() {
  const api = useApi();
  useEffect(() => { registerForPush().then((t) => (t ? api.savePushToken(t) : undefined)).catch(() => {}); }, [api]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.black } }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
