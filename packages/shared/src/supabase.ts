import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';

export type FarrachClient = SupabaseClient;

/**
 * Crea el cliente de Supabase de una app. Solo usa la clave pública (anon):
 * la seguridad la aplican RLS y las funciones de la base de datos.
 * NUNCA se debe incluir la clave service_role en una app.
 */
export function createFarrachClient(opts: { url?: string; anonKey?: string; storageKey: string }): FarrachClient | null {
  if (!opts.url || !opts.anonKey) return null;
  if (/service_role/.test(decodeJwtRole(opts.anonKey) ?? '')) {
    throw new Error('Configuración insegura: no uses la clave service_role en la app.');
  }
  const client = createClient(opts.url, opts.anonKey, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      storageKey: opts.storageKey,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }
  return client;
}

function decodeJwtRole(jwt: string): string | null {
  try {
    const part = jwt.split('.')[1];
    if (!part) return null;
    const json = globalThis.atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

/** Traduce errores habituales de Supabase al español. */
export function humanError(err: unknown): string {
  const raw = typeof err === 'string' ? err : (err as { message?: string } | null)?.message ?? '';
  const m = raw.toLowerCase();
  if (!raw) return 'Ha ocurrido un error. Inténtalo de nuevo.';
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Confirma tu correo electrónico antes de iniciar sesión.';
  if (m.includes('user already registered')) return 'Ya existe una cuenta con este correo.';
  if (m.includes('password should be')) return 'La contraseña no cumple los requisitos de seguridad.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera unos minutos.';
  if (m.includes('network') || m.includes('fetch')) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  if (m.includes('row-level security') || m.includes('permission denied')) return 'No tienes permiso para realizar esta acción.';
  if (m.includes('jwt expired')) return 'Tu sesión ha caducado. Vuelve a iniciar sesión.';
  return raw;
}

const urlCache = new Map<string, { url: string; exp: number }>();
/** URL firmada temporal para archivos privados (fotos y vídeos). */
export async function signedUrl(client: FarrachClient, bucket: string, path: string, seconds = 3600): Promise<string | null> {
  const key = `${bucket}/${path}`;
  const hit = urlCache.get(key);
  if (hit && hit.exp > Date.now() + 60_000) return hit.url;
  const { data, error } = await client.storage.from(bucket).createSignedUrl(path, seconds);
  if (error || !data) return null;
  urlCache.set(key, { url: data.signedUrl, exp: Date.now() + seconds * 1000 });
  return data.signedUrl;
}

/** Sube un archivo local (uri de image-picker) a Storage. */
export async function uploadFromUri(
  client: FarrachClient, bucket: string, path: string, uri: string, contentType: string,
): Promise<string> {
  const res = await fetch(uri);
  const body = await res.arrayBuffer();
  const { error } = await client.storage.from(bucket).upload(path, body, { contentType, upsert: false });
  if (error) throw error;
  return path;
}

/** Comprueba errores de las respuestas de Supabase y devuelve los datos tipados. */
export function must<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(humanError(res.error));
  return res.data as T;
}
