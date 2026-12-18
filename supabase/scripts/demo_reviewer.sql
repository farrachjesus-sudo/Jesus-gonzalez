-- =====================================================================
-- FARRACH PERFORMANCE · Cuenta de demostración para revisores de Google Play
-- =====================================================================
-- Datos 100 % FICTICIOS. No usar nunca una cuenta de cliente real.
--
-- 1. En el panel de Supabase → Authentication → Users → "Add user",
--    crea el usuario con un correo de demostración (p. ej. revision@TU-DOMINIO)
--    y una contraseña generada SOLO para la revisión. Marca "Auto confirm".
--    La contraseña NO se guarda en este repositorio: escríbela únicamente en
--    Play Console → Acceso a la app.
-- 2. Sustituye el correo de abajo y ejecuta este script en el editor SQL.
-- 3. Al terminar la revisión, cambia la contraseña o elimina la cuenta.
-- =====================================================================
do $$
declare
  v_email text := 'revision@example.com';   -- ← CAMBIAR
  v_uid uuid;
  v_tpl uuid;
  v_ap uuid;
begin
  select id into v_uid from auth.users where lower(email) = lower(v_email);
  if v_uid is null then raise exception 'Primero crea el usuario % en Authentication.', v_email; end if;

  update public.profiles set full_name = 'Cliente Demostración', phone = '0000-0000' where id = v_uid;

  insert into public.clients (id, status, age, goal, experience, modality, level, max_intensity, activated_at)
  values (v_uid, 'activa', 30, 'Cuenta de demostración para revisión', 'Ninguna', 'mixta', 'inicial', 'fuerte', now())
  on conflict (id) do update set status = 'activa', activated_at = now();

  insert into public.conversations (client_id) values (v_uid) on conflict do nothing;

  select id into v_tpl from public.workout_templates where name = 'Circuito FARRACH' and client_id is null limit 1;
  if v_tpl is null then raise exception 'No se encontró la rutina "Circuito FARRACH" (migración 5).'; end if;

  -- Rutina corta para comprobar el cronómetro rápidamente (20 s / 10 s / 2 ciclos)
  insert into public.workout_assignments (template_id, client_id, scheduled_date, work_s, rest_s, cycles, coach_notes)
  values (v_tpl, v_uid, (now() at time zone 'America/Costa_Rica')::date, 20, 10, 2,
          'Rutina de demostración: tiempos reducidos para revisar el cronómetro.');

  -- Progreso ficticio (para ver los gráficos)
  insert into public.progress_records (client_id, recorded_on, body_weight_kg, waist_cm, notes)
  select v_uid, current_date - (g * 7), 80 - g * 0.4, 90 - g * 0.3, 'Dato ficticio de demostración'
  from generate_series(0, 5) g;

  -- Sesión grupal futura para probar reservas
  insert into public.training_appointments (title, mode, category, starts_at, ends_at, capacity, location, notes)
  values ('Grupo boxeo técnico (DEMO)', 'grupal', 'boxeo',
          date_trunc('day', now()) + interval '2 days 18 hours', date_trunc('day', now()) + interval '2 days 19 hours',
          6, 'Sesión de demostración', 'Sesión ficticia para revisión de la app')
  returning id into v_ap;

  insert into public.notifications (user_id, kind, title, body)
  values (v_uid, 'rutina', 'NUEVA RUTINA', 'Tu entrenador ha actualizado tu planificación.');

  raise notice 'Cuenta de demostración lista: % (sesión %)', v_email, v_ap;
end $$;
