// Utilidades compartidas por las Edge Functions de FARRACH PERFORMANCE.
// La clave service_role SOLO existe aquí, en el servidor (variable de entorno
// inyectada por Supabase). Nunca se incluye en las aplicaciones.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Configuración del servidor incompleta.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Verifica el JWT de la petición y que el usuario tenga el rol admin en la base de datos. */
export async function requireAdmin(req: Request, admin: SupabaseClient): Promise<string> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw new HttpError(401, 'Sesión no válida.');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sesión no válida.');
  const { data: role } = await admin.from('user_roles').select('role').eq('user_id', data.user.id).eq('role', 'admin').maybeSingle();
  if (!role) throw new HttpError(403, 'Acceso denegado: se requieren permisos de administrador.');
  return data.user.id;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    try { return await fn(req); } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Error interno. Inténtalo de nuevo.' }, 500);
    }
  };
}
