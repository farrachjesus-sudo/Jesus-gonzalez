-- =====================================================================
-- FARRACH PERFORMANCE · Funciones, disparadores y operaciones (RPC)
-- Todas las funciones SECURITY DEFINER fijan search_path = '' y
-- comprueban permisos explícitamente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Comprobaciones de rol
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_active_client()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clients
    where id = auth.uid() and status = 'activa'
  );
$$;

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acceso restringido al administrador' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Notificaciones internas (solo se invoca desde otras funciones)
-- ---------------------------------------------------------------------
create or replace function public.notify_user(
  p_user uuid, p_kind text, p_title text, p_body text, p_data jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, data)
  values (p_user, p_kind, p_title, p_body, coalesce(p_data, '{}'::jsonb));
$$;

create or replace function public.notify_admins(
  p_kind text, p_title text, p_body text, p_data jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, data)
  select ur.user_id, p_kind, p_title, p_body, coalesce(p_data, '{}'::jsonb)
  from public.user_roles ur where ur.role = 'admin';
$$;

-- ---------------------------------------------------------------------
-- Alta de usuarios: perfil + rol cliente + solicitud de inscripción
-- (los datos de inscripción llegan en raw_user_meta_data desde la app
--  de clientes; así funciona aunque se exija confirmar el correo)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_fee integer;
  v_name text := left(btrim(coalesce(meta ->> 'full_name', '')), 120);
  v_phone text := nullif(left(btrim(coalesce(meta ->> 'phone', '')), 30), '');
  v_modality public.training_modality;
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id, v_name, new.email, v_phone);

  -- Todo usuario nuevo es cliente. El rol admin NUNCA se asigna aquí.
  insert into public.user_roles (user_id, role) values (new.id, 'client');

  if meta ->> 'app' = 'clientes' and (meta ->> 'consent_data')::boolean is true then
    select registration_fee_crc into v_fee from public.business_settings where id = 1;
    v_modality := case meta ->> 'modality'
      when 'grupal' then 'grupal'::public.training_modality
      when 'mixta' then 'mixta'::public.training_modality
      else 'individual'::public.training_modality end;

    insert into public.clients (id, status, age, goal, experience, modality)
    values (
      new.id, 'pendiente',
      nullif(meta ->> 'age', '')::smallint,
      left(meta ->> 'goal', 500),
      left(meta ->> 'experience', 500),
      v_modality
    );

    insert into public.registration_requests
      (user_id, full_name, email, phone, age, goal, experience, modality, consent_data, fee_crc)
    values (
      new.id, v_name, new.email, coalesce(v_phone, ''),
      (meta ->> 'age')::smallint, left(meta ->> 'goal', 500),
      left(meta ->> 'experience', 500), v_modality, true, coalesce(v_fee, 2000)
    );

    insert into public.conversations (client_id) values (new.id);

    perform public.notify_user(new.id, 'inscripcion', 'INSCRIPCIÓN',
      'Tu solicitud ha sido recibida.');
    perform public.notify_admins('nueva_solicitud', 'NUEVA SOLICITUD',
      v_name || ' ha solicitado su inscripción.', jsonb_build_object('user_id', new.id));
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Asignar administrador: SOLO ejecutable por el propietario de la base de
-- datos (editor SQL de Supabase / service_role). Nunca desde las apps.
create or replace function public.grant_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'No existe un usuario con ese correo';
  end if;
  insert into public.profiles (id, email) values (v_id, p_email) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (v_id, 'admin') on conflict do nothing;
  delete from public.user_roles where user_id = v_id and role = 'client';
end;
$$;
revoke all on function public.grant_admin(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- INSCRIPCIONES (administrador)
-- ---------------------------------------------------------------------
create or replace function public.admin_mark_registration_pending_payment(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare r public.registration_requests;
begin
  perform public.require_admin();
  select * into r from public.registration_requests where id = p_request for update;
  if r.id is null then raise exception 'Solicitud no encontrada'; end if;
  if r.status <> 'solicitada' then
    raise exception 'La solicitud no está en estado "solicitada"';
  end if;
  update public.registration_requests
     set status = 'pendiente_pago', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;
  perform public.notify_user(r.user_id, 'inscripcion', 'INSCRIPCIÓN',
    'Tu solicitud fue revisada. Pendiente del pago de inscripción.');
end;
$$;

create or replace function public.admin_register_registration_payment(
  p_request uuid,
  p_method public.payment_method,
  p_reference text default null,
  p_paid_at timestamptz default now(),
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.registration_requests;
  v_payment uuid;
begin
  perform public.require_admin();
  select * into r from public.registration_requests where id = p_request for update;
  if r.id is null then raise exception 'Solicitud no encontrada'; end if;
  if r.status not in ('solicitada', 'pendiente_pago') then
    raise exception 'La solicitud no admite registrar el pago en su estado actual';
  end if;

  insert into public.payments
    (client_id, registration_request_id, concept, amount_crc, method, reference, paid_at, notes, recorded_by)
  values
    (r.user_id, r.id, 'inscripcion', r.fee_crc, p_method, nullif(btrim(p_reference), ''),
     coalesce(p_paid_at, now()), p_notes, auth.uid())
  returning id into v_payment;

  update public.registration_requests
     set status = 'pago_registrado', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;

  return v_payment;
end;
$$;

create or replace function public.admin_approve_registration(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare r public.registration_requests;
begin
  perform public.require_admin();
  select * into r from public.registration_requests where id = p_request for update;
  if r.id is null then raise exception 'Solicitud no encontrada'; end if;
  if r.status <> 'pago_registrado' then
    raise exception 'No se puede confirmar sin un pago de inscripción registrado';
  end if;
  if not exists (
    select 1 from public.payments
    where registration_request_id = r.id and concept = 'inscripcion' and status = 'registrado'
  ) then
    raise exception 'No hay pago de inscripción vigente';
  end if;

  update public.registration_requests
     set status = 'confirmada', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;

  insert into public.clients (id, status, age, goal, experience, modality, activated_at)
  values (r.user_id, 'activa', r.age, r.goal, r.experience, r.modality, now())
  on conflict (id) do update
     set status = 'activa', activated_at = now(), suspended_at = null;

  insert into public.conversations (client_id) values (r.user_id) on conflict do nothing;

  perform public.notify_user(r.user_id, 'inscripcion', 'BIENVENIDO A FARRACH PERFORMANCE',
    'Tu inscripción está confirmada. Tu cuenta ya está activa.');
end;
$$;

create or replace function public.admin_reject_registration(p_request uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare r public.registration_requests;
begin
  perform public.require_admin();
  select * into r from public.registration_requests where id = p_request for update;
  if r.id is null then raise exception 'Solicitud no encontrada'; end if;
  if r.status in ('confirmada', 'rechazada', 'cancelada') then
    raise exception 'La solicitud ya está cerrada';
  end if;
  update public.registration_requests
     set status = 'rechazada', rejection_reason = p_reason,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;
  perform public.notify_user(r.user_id, 'inscripcion', 'INSCRIPCIÓN',
    'Tu solicitud no ha podido aprobarse. Contacta con tu entrenador para más información.');
end;
$$;

-- El cliente puede cancelar su propia solicitud abierta
create or replace function public.cancel_my_registration()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.registration_requests
     set status = 'cancelada'
   where user_id = auth.uid() and status in ('solicitada', 'pendiente_pago');
  if not found then raise exception 'No tienes solicitudes abiertas que cancelar'; end if;
end;
$$;

-- Nueva solicitud tras rechazo/cancelación (usuario ya registrado)
create or replace function public.resubmit_registration(
  p_full_name text, p_phone text, p_age smallint, p_goal text,
  p_experience text, p_modality public.training_modality, p_consent boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_fee integer; v_email text;
begin
  if auth.uid() is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  if p_consent is not true then raise exception 'Debes aceptar el tratamiento de datos'; end if;
  if exists (select 1 from public.clients where id = auth.uid() and status = 'activa') then
    raise exception 'Tu cuenta ya está activa';
  end if;
  select registration_fee_crc into v_fee from public.business_settings where id = 1;
  select email into v_email from auth.users where id = auth.uid();

  insert into public.clients (id, status, age, goal, experience, modality)
  values (auth.uid(), 'pendiente', p_age, p_goal, p_experience, p_modality)
  on conflict (id) do update set age = excluded.age, goal = excluded.goal,
    experience = excluded.experience, modality = excluded.modality;
  insert into public.conversations (client_id) values (auth.uid()) on conflict do nothing;

  insert into public.registration_requests
    (user_id, full_name, email, phone, age, goal, experience, modality, consent_data, fee_crc)
  values (auth.uid(), p_full_name, v_email, p_phone, p_age, p_goal, p_experience, p_modality, true, v_fee)
  returning id into v_id;

  perform public.notify_user(auth.uid(), 'inscripcion', 'INSCRIPCIÓN', 'Tu solicitud ha sido recibida.');
  perform public.notify_admins('nueva_solicitud', 'NUEVA SOLICITUD',
    p_full_name || ' ha solicitado su inscripción.', jsonb_build_object('user_id', auth.uid()));
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- CUENTAS DE CLIENTE (administrador)
-- ---------------------------------------------------------------------
create or replace function public.admin_set_client_status(p_client uuid, p_status public.account_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.clients
     set status = p_status,
         activated_at = case when p_status = 'activa' then coalesce(activated_at, now()) else activated_at end,
         suspended_at = case when p_status = 'suspendida' then now() else null end
   where id = p_client;
  if not found then raise exception 'Cliente no encontrado'; end if;
  if p_status = 'activa' then
    insert into public.conversations (client_id) values (p_client) on conflict do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- PAGOS (anulación controlada; los pagos no se borran)
-- ---------------------------------------------------------------------
create or replace function public.admin_void_payment(p_payment uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  perform public.require_admin();
  select * into p from public.payments where id = p_payment for update;
  if p.id is null then raise exception 'Pago no encontrado'; end if;
  if p.status = 'anulado' then raise exception 'El pago ya está anulado'; end if;
  update public.payments
     set status = 'anulado', voided_by = auth.uid(), voided_at = now(),
         notes = left(coalesce(notes || ' · ', '') || 'Anulado: ' || coalesce(p_reason, ''), 500)
   where id = p_payment;
  -- Si era la inscripción de una solicitud aún no confirmada, vuelve a pendiente de pago
  if p.concept = 'inscripcion' and p.registration_request_id is not null then
    update public.registration_requests set status = 'pendiente_pago'
     where id = p.registration_request_id and status = 'pago_registrado';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- RUTINAS: notificar asignaciones
-- ---------------------------------------------------------------------
create or replace function public.on_assignment_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_name text;
begin
  select name into v_name from public.workout_templates where id = new.template_id;
  perform public.notify_user(new.client_id, 'nueva_rutina', 'NUEVA RUTINA',
    'Tu entrenador ha actualizado tu planificación: ' || coalesce(v_name, 'nueva rutina') || '.',
    jsonb_build_object('assignment_id', new.id));
  return new;
end;
$$;
create trigger workout_assignments_notify after insert on public.workout_assignments
  for each row execute function public.on_assignment_created();

-- La plantilla individual solo se puede asignar a su cliente
create or replace function public.check_assignment_template()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_owner uuid;
begin
  select client_id into v_owner from public.workout_templates where id = new.template_id;
  if v_owner is not null and v_owner <> new.client_id then
    raise exception 'Esta rutina individual pertenece a otro cliente';
  end if;
  return new;
end;
$$;
create trigger workout_assignments_check before insert or update on public.workout_assignments
  for each row execute function public.check_assignment_template();

-- ---------------------------------------------------------------------
-- ENTRENAMIENTOS DEL CLIENTE
-- ---------------------------------------------------------------------
-- Iniciar sesión de entrenamiento; valida propiedad, estado e intensidad.
create or replace function public.start_workout_session(
  p_assignment uuid, p_intensity public.intensity_level
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.workout_assignments;
  v_max public.intensity_level;
  v_id uuid;
begin
  if not public.is_active_client() then
    raise exception 'Tu cuenta no está activa' using errcode = '42501';
  end if;
  select * into a from public.workout_assignments
   where id = p_assignment and client_id = auth.uid() and status = 'activa';
  if a.id is null then raise exception 'Rutina no disponible'; end if;
  select max_intensity into v_max from public.clients where id = auth.uid();
  -- El orden del enum es suave < fuerte < extremo
  if p_intensity > v_max then
    raise exception 'Intensidad no autorizada por tu entrenador';
  end if;
  insert into public.workout_sessions (client_id, assignment_id, template_id, intensity)
  values (auth.uid(), a.id, a.template_id, p_intensity)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.finish_workout_session(
  p_session uuid, p_status public.session_status, p_total_seconds integer,
  p_cycles_completed smallint, p_rpe smallint default null, p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare s public.workout_sessions;
begin
  if p_status = 'en_curso' then raise exception 'Estado final no válido'; end if;
  select * into s from public.workout_sessions
   where id = p_session and client_id = auth.uid() for update;
  if s.id is null then raise exception 'Sesión no encontrada' using errcode = '42501'; end if;
  if s.status <> 'en_curso' then raise exception 'La sesión ya fue cerrada'; end if;
  update public.workout_sessions
     set status = p_status, finished_at = now(), total_seconds = p_total_seconds,
         cycles_completed = p_cycles_completed, rpe = p_rpe, notes = p_notes
   where id = p_session;
  if p_status = 'completada' then
    perform public.notify_user(auth.uid(), 'entrenamiento_completado', 'ENTRENAMIENTO COMPLETADO',
      'Tu progreso se ha guardado correctamente.', jsonb_build_object('session_id', p_session));
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- RESERVAS: capacidad garantizada en la base de datos
-- ---------------------------------------------------------------------
create or replace function public.enforce_booking_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ap public.training_appointments;
  v_taken integer;
  v_active boolean := new.status in ('solicitada', 'confirmada', 'asistio');
begin
  if tg_op = 'UPDATE' and old.status in ('solicitada', 'confirmada', 'asistio') then
    return new; -- ya ocupaba plaza
  end if;
  if not v_active then return new; end if;

  -- Bloqueo de la sesión para evitar sobre-reservas concurrentes
  select * into ap from public.training_appointments where id = new.appointment_id for update;
  if ap.id is null then raise exception 'Sesión no encontrada'; end if;
  if ap.status <> 'programada' then raise exception 'La sesión no está disponible'; end if;
  if ap.client_id is not null and ap.client_id <> new.client_id then
    raise exception 'Esta sesión individual está reservada para otro cliente';
  end if;

  select count(*) into v_taken from public.appointment_bookings
   where appointment_id = new.appointment_id
     and status in ('solicitada', 'confirmada', 'asistio')
     and id <> new.id;
  if v_taken >= ap.capacity then
    raise exception 'No quedan plazas disponibles en esta sesión' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger appointment_bookings_capacity before insert or update of status on public.appointment_bookings
  for each row execute function public.enforce_booking_capacity();

-- No reducir la capacidad por debajo de las plazas ocupadas
create or replace function public.check_capacity_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_taken integer;
begin
  if new.capacity < old.capacity then
    select count(*) into v_taken from public.appointment_bookings
     where appointment_id = new.id and status in ('solicitada', 'confirmada', 'asistio');
    if v_taken > new.capacity then
      raise exception 'Hay % plazas ocupadas; no se puede reducir la capacidad a %', v_taken, new.capacity;
    end if;
  end if;
  return new;
end;
$$;
create trigger training_appointments_capacity before update of capacity on public.training_appointments
  for each row execute function public.check_capacity_change();

-- Reservar (cliente)
create or replace function public.book_appointment(p_appointment uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; ap public.training_appointments;
begin
  if not public.is_active_client() then
    raise exception 'Tu cuenta no está activa' using errcode = '42501';
  end if;
  select * into ap from public.training_appointments where id = p_appointment;
  if ap.id is null or ap.status <> 'programada' then raise exception 'La sesión no está disponible'; end if;
  if ap.starts_at <= now() then raise exception 'La sesión ya comenzó'; end if;

  insert into public.appointment_bookings (appointment_id, client_id, status)
  values (p_appointment, auth.uid(), 'solicitada')
  on conflict (appointment_id, client_id) do update
     set status = 'solicitada', cancelled_at = null
   where public.appointment_bookings.status = 'cancelada'
  returning id into v_id;
  if v_id is null then raise exception 'Ya tienes una reserva en esta sesión'; end if;

  perform public.notify_admins('nueva_reserva', 'NUEVA RESERVA',
    'Nueva solicitud de reserva: ' || ap.title, jsonb_build_object('booking_id', v_id));
  return v_id;
end;
$$;

-- Cancelar reserva (cliente) respetando las horas de antelación
create or replace function public.cancel_my_booking(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare b public.appointment_bookings; ap public.training_appointments; v_hours smallint;
begin
  select * into b from public.appointment_bookings
   where id = p_booking and client_id = auth.uid() for update;
  if b.id is null then raise exception 'Reserva no encontrada' using errcode = '42501'; end if;
  if b.status not in ('solicitada', 'confirmada') then raise exception 'La reserva no se puede cancelar'; end if;
  select * into ap from public.training_appointments where id = b.appointment_id;
  select booking_cancel_hours into v_hours from public.business_settings where id = 1;
  if ap.starts_at - make_interval(hours => v_hours) < now() then
    raise exception 'Solo puedes cancelar con al menos % horas de antelación', v_hours;
  end if;
  update public.appointment_bookings set status = 'cancelada', cancelled_at = now() where id = p_booking;
end;
$$;

-- Gestionar reserva (administrador): confirmar, asistencia, cancelar
create or replace function public.admin_set_booking_status(p_booking uuid, p_status public.booking_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare b public.appointment_bookings; v_title text;
begin
  perform public.require_admin();
  select * into b from public.appointment_bookings where id = p_booking;
  if b.id is null then raise exception 'Reserva no encontrada'; end if;
  update public.appointment_bookings
     set status = p_status,
         cancelled_at = case when p_status = 'cancelada' then now() else null end
   where id = p_booking;
  select title into v_title from public.training_appointments where id = b.appointment_id;
  if p_status = 'confirmada' then
    perform public.notify_user(b.client_id, 'reserva', 'RESERVA CONFIRMADA',
      'Tu plaza está confirmada: ' || v_title || '.', jsonb_build_object('booking_id', p_booking));
  elsif p_status = 'cancelada' then
    perform public.notify_user(b.client_id, 'reserva', 'RESERVA CANCELADA',
      'Tu reserva para ' || v_title || ' fue cancelada.', jsonb_build_object('booking_id', p_booking));
  end if;
end;
$$;

-- Añadir cliente a una sesión (administrador)
create or replace function public.admin_add_booking(p_appointment uuid, p_client uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  perform public.require_admin();
  insert into public.appointment_bookings (appointment_id, client_id, status)
  values (p_appointment, p_client, 'confirmada')
  on conflict (appointment_id, client_id) do update set status = 'confirmada', cancelled_at = null
  returning id into v_id;
  perform public.notify_user(p_client, 'reserva', 'RESERVA CONFIRMADA', 'Tu plaza está confirmada.',
    jsonb_build_object('booking_id', v_id));
  return v_id;
end;
$$;

-- Cancelar sesión completa (administrador)
create or replace function public.admin_cancel_appointment(p_appointment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare ap public.training_appointments; b record;
begin
  perform public.require_admin();
  update public.training_appointments set status = 'cancelada' where id = p_appointment
  returning * into ap;
  if ap.id is null then raise exception 'Sesión no encontrada'; end if;
  for b in
    update public.appointment_bookings set status = 'cancelada', cancelled_at = now()
     where appointment_id = p_appointment and status in ('solicitada', 'confirmada')
    returning client_id
  loop
    perform public.notify_user(b.client_id, 'reserva', 'SESIÓN CANCELADA',
      'La sesión ' || ap.title || ' ha sido cancelada por tu entrenador.');
  end loop;
end;
$$;

-- Disponibilidad pública para clientes (sin exponer quién reservó)
create or replace function public.appointment_availability(p_from timestamptz, p_to timestamptz)
returns table (
  id uuid, title text, mode public.appointment_mode, category public.workout_category,
  starts_at timestamptz, ends_at timestamptz, capacity smallint, taken integer,
  location text, my_booking_id uuid, my_booking_status public.booking_status
)
language sql
stable
security definer
set search_path = ''
as $$
  select ap.id, ap.title, ap.mode, ap.category, ap.starts_at, ap.ends_at, ap.capacity,
         (select count(*)::int from public.appointment_bookings b
           where b.appointment_id = ap.id and b.status in ('solicitada', 'confirmada', 'asistio')),
         ap.location,
         mine.id, mine.status
    from public.training_appointments ap
    left join public.appointment_bookings mine
      on mine.appointment_id = ap.id and mine.client_id = auth.uid()
   where public.is_active_client()
     and ap.status = 'programada'
     and ap.starts_at between p_from and p_to
     and (ap.client_id is null or ap.client_id = auth.uid())
   order by ap.starts_at;
$$;

-- ---------------------------------------------------------------------
-- MENSAJERÍA
-- ---------------------------------------------------------------------
create or replace function public.on_message_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_client uuid; v_name text;
begin
  update public.conversations set last_message_at = new.created_at
   where id = new.conversation_id returning client_id into v_client;
  if new.sender_id = v_client then
    select full_name into v_name from public.profiles where id = v_client;
    perform public.notify_admins('mensaje', 'NUEVO MENSAJE',
      coalesce(nullif(v_name, ''), 'Un cliente') || ': ' || left(new.body, 80),
      jsonb_build_object('conversation_id', new.conversation_id));
  else
    perform public.notify_user(v_client, 'mensaje', 'MENSAJE DE TU ENTRENADOR',
      left(new.body, 120), jsonb_build_object('conversation_id', new.conversation_id));
  end if;
  return new;
end;
$$;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.on_message_created();

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or exists (
    select 1 from public.conversations where id = p_conversation and client_id = auth.uid()
  )) then
    raise exception 'Acceso denegado' using errcode = '42501';
  end if;
  update public.messages set read_at = now()
   where conversation_id = p_conversation and read_at is null and sender_id <> auth.uid();
end;
$$;

-- ---------------------------------------------------------------------
-- NOTIFICACIONES
-- ---------------------------------------------------------------------
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null
     and (p_ids is null or id = any (p_ids));
$$;

-- Aviso manual del administrador a uno o a todos los clientes activos
create or replace function public.admin_send_notification(
  p_title text, p_body text, p_client uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  perform public.require_admin();
  if char_length(btrim(p_title)) = 0 or char_length(btrim(p_body)) = 0 then
    raise exception 'Título y mensaje son obligatorios';
  end if;
  insert into public.notifications (user_id, kind, title, body)
  select c.id, 'aviso', left(p_title, 120), left(p_body, 500)
    from public.clients c
   where c.status = 'activa' and (p_client is null or c.id = p_client);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- ELIMINACIÓN DE CUENTA
-- ---------------------------------------------------------------------
create or replace function public.request_my_account_deletion(p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_email text;
begin
  if auth.uid() is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  select email into v_email from auth.users where id = auth.uid();
  select id into v_id from public.account_deletion_requests
   where user_id = auth.uid() and status in ('pendiente', 'en_proceso');
  if v_id is not null then return v_id; end if;
  insert into public.account_deletion_requests (user_id, email, reason, source)
  values (auth.uid(), v_email, left(p_reason, 1000), 'app') returning id into v_id;
  perform public.notify_admins('eliminacion', 'SOLICITUD DE ELIMINACIÓN',
    'Un cliente ha solicitado eliminar su cuenta.', jsonb_build_object('request_id', v_id));
  return v_id;
end;
$$;

-- Solicitud desde la página web pública (sin sesión). Se verifica la
-- identidad por correo antes de eliminar nada; no revela si existe la cuenta.
create or replace function public.request_account_deletion_public(p_email text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_recent integer;
begin
  if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 254 then
    raise exception 'Correo electrónico no válido';
  end if;
  select count(*) into v_recent from public.account_deletion_requests
   where lower(email) = lower(p_email) and created_at > now() - interval '1 day';
  if v_recent > 0 then return; end if; -- limita duplicados
  insert into public.account_deletion_requests (email, reason, source)
  values (lower(btrim(p_email)), left(p_reason, 1000), 'web');
  perform public.notify_admins('eliminacion', 'SOLICITUD DE ELIMINACIÓN (WEB)',
    'Nueva solicitud de eliminación recibida desde la web.');
end;
$$;

create or replace function public.admin_update_deletion_request(
  p_request uuid, p_status public.deletion_status, p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.account_deletion_requests
     set status = p_status, admin_notes = p_notes, processed_by = auth.uid(),
         processed_at = case when p_status in ('completada', 'rechazada') then now() else null end
   where id = p_request;
  if not found then raise exception 'Solicitud no encontrada'; end if;
end;
$$;

-- ---------------------------------------------------------------------
-- PANEL PRINCIPAL DEL ADMINISTRADOR
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today_start timestamptz := date_trunc('day', now() at time zone 'America/Costa_Rica') at time zone 'America/Costa_Rica';
  v_result jsonb;
begin
  perform public.require_admin();
  select jsonb_build_object(
    'total_clients',        (select count(*) from public.clients),
    'active_clients',       (select count(*) from public.clients where status = 'activa'),
    'open_requests',        (select count(*) from public.registration_requests where status in ('solicitada','pendiente_pago','pago_registrado')),
    'pending_payments',     (select count(*) from public.registration_requests where status in ('solicitada','pendiente_pago')),
    'payments_month_crc',   (select coalesce(sum(amount_crc),0) from public.payments
                              where status = 'registrado' and paid_at >= date_trunc('month', now())),
    'payments_month_count', (select count(*) from public.payments
                              where status = 'registrado' and paid_at >= date_trunc('month', now())),
    'upcoming_appointments',(select count(*) from public.training_appointments
                              where status = 'programada' and starts_at >= now()),
    'today_appointments',   (select count(*) from public.training_appointments
                              where status = 'programada' and starts_at >= v_today_start
                                and starts_at < v_today_start + interval '1 day'),
    'today_bookings',       (select count(*) from public.appointment_bookings b
                              join public.training_appointments ap on ap.id = b.appointment_id
                              where b.status in ('solicitada','confirmada')
                                and ap.starts_at >= v_today_start and ap.starts_at < v_today_start + interval '1 day'),
    'pending_bookings',     (select count(*) from public.appointment_bookings where status = 'solicitada'),
    'active_assignments',   (select count(*) from public.workout_assignments where status = 'activa'),
    'sessions_completed_7d',(select count(*) from public.workout_sessions
                              where status = 'completada' and finished_at >= now() - interval '7 days'),
    'unread_messages',      (select count(*) from public.messages m
                              join public.conversations c on c.id = m.conversation_id
                              where m.read_at is null and m.sender_id = c.client_id),
    'pending_deletions',    (select count(*) from public.account_deletion_requests where status in ('pendiente','en_proceso'))
  ) into v_result;
  return v_result;
end;
$$;
