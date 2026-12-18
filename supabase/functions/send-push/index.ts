// Envío de notificaciones push (Expo Push Service).
// Se llama desde un Database Webhook de Supabase en INSERT de public.notifications.
// Protegido con un secreto compartido (cabecera x-webhook-secret).
import { HttpError, handle, json, serviceClient } from '../_shared/admin.ts';

Deno.serve(handle(async (req) => {
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) throw new HttpError(401, 'No autorizado.');
  const payload = await req.json().catch(() => ({}));
  const n = payload.record;
  if (payload.type !== 'INSERT' || !n?.user_id) return json({ skipped: true });

  const admin = serviceClient();
  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', n.user_id);
  if (!tokens?.length) return json({ sent: 0 });

  const messages = tokens.map((t) => ({
    to: t.token, title: n.title, body: n.body, sound: 'default', channelId: 'farrach',
    data: { ...(n.data ?? {}), kind: n.kind, notification_id: n.id },
  }));
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  const out = await res.json().catch(() => ({}));
  // Elimina tokens que Expo reporta como no registrados.
  const tickets: { status: string; details?: { error?: string } }[] = out.data ?? [];
  const dead = tickets.map((tk, i) => (tk.details?.error === 'DeviceNotRegistered' ? tokens[i].token : null)).filter(Boolean);
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead as string[]);
  return json({ sent: messages.length, removed: dead.length });
}));
