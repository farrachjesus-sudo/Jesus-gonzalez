import Constants from 'expo-constants';
import { createFarrachClient } from '@farrach/shared';

// Primero la variable de entorno; si no existe, el valor que dejó app.config.ts en extra.
const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabaseAnonKey?: string };

export const supabase = createFarrachClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey,
  storageKey: 'farrach-clientes-auth',
});
