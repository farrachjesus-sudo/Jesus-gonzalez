import { createFarrachClient } from '@farrach/shared';

export const supabase = createFarrachClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  storageKey: 'farrach-admin-auth',
});
