// Alta directa de un cliente desde FARRACH PERFORMANCE ADMIN.
// Envía una invitación por correo (el cliente define su contraseña con
// «¿Olvidaste tu contraseña?» en la app). No se generan contraseñas.
import { HttpError, handle, json, requireAdmin, serviceClient } from '../_shared/admin.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MODALITIES = ['individual', 'grupal', 'mixta'];

Deno.serve(handle(async (req) => {
  const admin = serviceClient();
  const adminId = await requireAdmin(req, admin);
  const b = await req.json().catch(() => ({}));
  const email = String(b.email ?? '').trim().toLowerCase();
  const fullName = String(b.fullName ?? '').trim().slice(0, 120);
  const phone = String(b.phone ?? '').trim().slice(0, 30);
  const age = b.age == null || b.age === '' ? null : Number(b.age);
  const goal = String(b.goal ?? '').trim().slice(0, 500) || null;
  const modality = MODALITIES.includes(b.modality) ? b.modality : 'individual';
  const activate = b.activate === true;

  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Correo electrónico no válido.');
  if (fullName.length < 3) throw new HttpError(400, 'Indica el nombre completo.');
  if (age != null && !(Number.isInteger(age) && age >= 12 && age <= 100)) throw new HttpError(400, 'Edad no válida (12-100).');

  const { data: existing } = await admin.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (existing) throw new HttpError(409, 'Ya existe una cuenta con ese correo.');

  // Metadatos sin app='clientes': el trigger crea solo perfil + rol cliente.
  const { data: inv, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName, phone } });
  if (error || !inv.user) throw new HttpError(400, error?.message ?? 'No se pudo crear la cuenta.');
  const userId = inv.user.id;

  const now = new Date().toISOString();
  const { error: cErr } = await admin.from('clients').insert({
    id: userId, status: activate ? 'activa' : 'pendiente', age, goal, modality, activated_at: activate ? now : null,
  });
  if (cErr) {
    await admin.auth.admin.deleteUser(userId);
    throw new HttpError(400, 'No se pudo crear el expediente del cliente.');
  }
  await admin.from('conversations').insert({ client_id: userId });
  await admin.from('notifications').insert({
    user_id: userId, kind: 'bienvenida', title: 'FARRACH PERFORMANCE',
    body: activate ? 'Tu cuenta está activa. Tu entrenamiento está preparado.' : 'Tu cuenta ha sido creada por tu entrenador.',
  });
  console.log(`cliente ${userId} creado por ${adminId}`);
  return json({ user_id: userId });
}));
