import { createFarrachClient } from '@farrach/shared';

// Acceso literal a process.env para que Expo inserte los valores al compilar.
export const supabase = createFarrachClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  storageKey: 'farrach-clientes-auth',
});
