// Ejecuta una solicitud de eliminación de cuenta (Google Play / protección
// de datos). Borra el usuario de Auth (cascada a todos sus datos), sus
// fotografías de progreso y marca la solicitud como completada.
import { HttpError, handle, json, requireAdmin, serviceClient } from '../_shared/admin.ts';

Deno.serve(handle(async (req) => {
  const admin = serviceClient();
  const adminId = await requireAdmin(req, admin);
  const { request_id } = await req.json().catch(() => ({}));
  if (typeof request_id !== 'string') throw new HttpError(400, 'Solicitud no válida.');

  const { data: r } = await admin.from('account_deletion_requests').select('*').eq('id', request_id).maybeSingle();
  if (!r) throw new HttpError(404, 'Solicitud no encontrada.');
  if (r.status === 'completada' || r.status === 'rechazada') throw new HttpError(409, 'La solicitud ya fue cerrada.');

  let userId: string | null = r.user_id;
  if (!userId) {
    const { data: p } = await admin.from('profiles').select('id').ilike('email', r.email).maybeSingle();
    userId = p?.id ?? null;
  }

  if (userId) {
    const { data: isAdmin } = await admin.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
    if (isAdmin) throw new HttpError(403, 'No se puede eliminar una cuenta de administrador desde la app.');

    // Fotografías de progreso (carpeta = id del usuario)
    const { data: files } = await admin.storage.from('progress-photos').list(userId, { limit: 1000 });
    if (files?.length) await admin.storage.from('progress-photos').remove(files.map((f) => `${userId}/${f.name}`));

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw new HttpError(500, 'No se pudo eliminar la cuenta.');
  }

  // Registro mínimo de cumplimiento: se conserva el correo y la fecha.
  await admin.from('account_deletion_requests').update({
    status: 'completada', processed_by: adminId, processed_at: new Date().toISOString(), user_id: null,
    admin_notes: userId ? r.admin_notes : `${r.admin_notes ?? ''} (no existía cuenta con ese correo)`.trim(),
  }).eq('id', request_id);

  // Pagos: el historial contable se conserva anonimizado si la ley lo exige
  // (la FK payments.client_id usa ON DELETE SET NULL; ver DATABASE.md).
  return json({ ok: true, deleted_user: Boolean(userId) });
}));
