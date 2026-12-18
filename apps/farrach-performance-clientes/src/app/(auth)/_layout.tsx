import { Stack } from 'expo-router';
import { colors } from '@farrach/shared';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: colors.black }, headerTintColor: colors.gold, headerTitle: '',
      headerShadowVisible: false, contentStyle: { backgroundColor: colors.black },
    }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
