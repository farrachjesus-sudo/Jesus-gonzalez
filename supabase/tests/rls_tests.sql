-- =====================================================================
-- FARRACH PERFORMANCE · Pruebas de seguridad (RLS) y reglas de negocio
-- Se ejecutan con:  npm run test:db
-- Cada prueba simula a un usuario real con el rol `authenticated` o `anon`
-- y su id en request.jwt.claim.sub, igual que hace PostgREST en Supabase.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\o /dev/null

create schema tests;
grant usage on schema tests to anon, authenticated;
create table tests.results (n serial, name text, ok boolean, detail text);
grant insert, select on tests.results to anon, authenticated;
grant usage on sequence tests.results_n_seq to anon, authenticated;
create table tests.ids (k text primary key, id uuid);
grant select on tests.ids to anon, authenticated;

create function tests.ok(p_name text, p_cond boolean, p_detail text default null) returns void
language sql as $$ insert into tests.results (name, ok, detail) values (p_name, coalesce(p_cond, false), p_detail) $$;

-- Ejecuta SQL y comprueba que FALLA
create function tests.throws(p_name text, p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    perform tests.ok(p_name, true, sqlerrm);
    return;
  end;
  perform tests.ok(p_name, false, 'no lanzó error');
end $$;

-- Ejecuta SQL y comprueba que NO falla
create function tests.lives(p_name text, p_sql text) returns void language plpgsql as $$
begin
  execute p_sql;
  perform tests.ok(p_name, true);
exception when others then
  perform tests.ok(p_name, false, sqlerrm);
end $$;

create function tests.id(p_k text) returns uuid language sql stable as $$ select id from tests.ids where k = p_k $$;
grant execute on all functions in schema tests to anon, authenticated;

-- Cambiar de usuario (solo desde el superusuario de la prueba)
create procedure tests.as_user(p_k text) language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from tests.ids where k = p_k), ''), false);
end $$;

-- ---------------------------------------------------------------------
-- Alta de usuarios (equivale a supabase.auth.signUp)
-- ---------------------------------------------------------------------
insert into auth.users (email, raw_user_meta_data) values ('coach@farrach.test', '{}');
select public.grant_admin('coach@farrach.test');
insert into tests.ids select 'admin', id from auth.users where email = 'coach@farrach.test';

insert into auth.users (email, raw_user_meta_data)
select 'cliente' || i || '@farrach.test',
       jsonb_build_object('app', 'clientes', 'full_name', 'Cliente ' || i, 'phone', '8888000' || i,
                          'age', 20 + i, 'goal', 'Mejorar condición física', 'experience', 'Ninguna',
                          'modality', 'grupal', 'consent_data', true)
from generate_series(1, 8) i;
insert into tests.ids select 'c' || substring(email from 'cliente(\d+)@'), id from auth.users where email like 'cliente%';

-- Registro sin consentimiento: no crea solicitud
insert into auth.users (email, raw_user_meta_data)
values ('sinconsentimiento@farrach.test', '{"app":"clientes","full_name":"Sin Consentimiento","consent_data":false}');
insert into tests.ids select 'noconsent', id from auth.users where email = 'sinconsentimiento@farrach.test';

-- Intento de autoasignarse admin en los metadatos del registro
insert into auth.users (email, raw_user_meta_data)
values ('atacante@farrach.test', '{"app":"clientes","role":"admin","full_name":"Atacante","consent_data":true,"age":30,"goal":"x1","phone":"88880099"}');
insert into tests.ids select 'attacker', id from auth.users where email = 'atacante@farrach.test';

select tests.ok('Registro crea perfil, rol client y solicitud "solicitada" con ₡2.000',
  (select count(*) from public.registration_requests where status = 'solicitada' and fee_crc = 2000) = 9);
select tests.ok('Sin consentimiento no se crea solicitud',
  not exists (select 1 from public.registration_requests where user_id = tests.id('noconsent')));
select tests.ok('Metadatos "role: admin" no otorgan administrador',
  not exists (select 1 from public.user_roles where user_id = tests.id('attacker') and role = 'admin'));
select tests.ok('Administrador tiene rol admin y no rol client',
  (select array_agg(role::text) from public.user_roles where user_id = tests.id('admin')) = array['admin']);

-- =====================================================================
-- CLIENTE PENDIENTE (c1) — antes de aprobar
-- =====================================================================
call tests.as_user('c1');
set role authenticated;
select tests.ok('Cliente ve su propia solicitud', (select count(*) from public.registration_requests) = 1);
select tests.ok('Cliente pendiente no ve la biblioteca de ejercicios', (select count(*) from public.exercises) = 0);
select tests.ok('Cliente no ve perfiles ajenos', (select count(*) from public.profiles) = 1);
select tests.ok('Cliente no ve roles ajenos', (select count(*) from public.user_roles) = 1);
select tests.ok('is_admin() es falso para el cliente', not public.is_admin());
select tests.throws('Cliente no puede aprobar inscripciones',
  format('select public.admin_approve_registration(%L)', (select id from public.registration_requests limit 1)));
select tests.throws('Cliente no puede registrar pagos por RPC',
  format('select public.admin_register_registration_payment(%L, ''efectivo'')', (select id from public.registration_requests limit 1)));
select tests.throws('Cliente no puede insertar pagos directamente',
  format('insert into public.payments (client_id, concept, amount_crc, method, recorded_by) values (%L, ''sesion'', 2000, ''efectivo'', %L)', tests.id('c1'), tests.id('c1')));
select tests.throws('Cliente no puede convertirse en admin (user_roles)',
  format('insert into public.user_roles (user_id, role) values (%L, ''admin'')', tests.id('c1')));
select tests.throws('Cliente no puede ejecutar grant_admin', 'select public.grant_admin(''cliente1@farrach.test'')');
select tests.throws('Cliente no puede invocar notify_user',
  format('select public.notify_user(%L, ''x'', ''x'', ''x'')', tests.id('c2')));
select tests.throws('Cliente no puede ver el panel de administración', 'select public.admin_dashboard_stats()');
select tests.throws('Cliente no puede cambiar el correo del perfil (columna protegida)',
  'update public.profiles set email = ''otro@x.com''');
select tests.lives('Cliente puede actualizar su nombre y teléfono',
  'update public.profiles set full_name = ''Cliente Uno'', phone = ''88881111''');
update public.business_settings set registration_fee_crc = 1; -- RLS: 0 filas (se verifica abajo)
-- update sin filas afectadas: RLS oculta la fila
update public.clients set status = 'activa';
select tests.throws('Cliente no puede autoactivarse (estado de cuenta)', 'select public.admin_set_client_status(auth.uid(), ''activa'')');
reset role;
select tests.ok('El estado del cliente sigue pendiente', (select status from public.clients where id = tests.id('c1')) = 'pendiente');
select tests.ok('Cliente no pudo modificar la cuota de inscripción', (select registration_fee_crc from public.business_settings) = 2000);

-- =====================================================================
-- ADMINISTRADOR: inscripción → pago → confirmación
-- =====================================================================
call tests.as_user('admin');
set role authenticated;
select tests.ok('Admin ve todas las solicitudes', (select count(*) from public.registration_requests) = 9);
select tests.throws('No se puede confirmar sin pago registrado',
  format('select public.admin_approve_registration(%L)', (select id from public.registration_requests where user_id = tests.id('c1'))));
select tests.lives('Admin marca pendiente de pago',
  format('select public.admin_mark_registration_pending_payment(%L)', (select id from public.registration_requests where user_id = tests.id('c1'))));
select tests.lives('Admin registra pago de inscripción (SINPE Móvil)',
  format('select public.admin_register_registration_payment(%L, ''sinpe_movil'', ''REF-123'')', (select id from public.registration_requests where user_id = tests.id('c1'))));
select tests.ok('El pago registrado es de ₡2.000',
  (select amount_crc from public.payments where client_id = tests.id('c1') and concept = 'inscripcion') = 2000);
select tests.throws('No se puede registrar dos veces la inscripción',
  format('select public.admin_register_registration_payment(%L, ''efectivo'')', (select id from public.registration_requests where user_id = tests.id('c1'))));
select tests.lives('Admin confirma la inscripción',
  format('select public.admin_approve_registration(%L)', (select id from public.registration_requests where user_id = tests.id('c1'))));
-- Activar al resto (c2..c8) con su pago
do $$
declare r record;
begin
  for r in select id from public.registration_requests where status = 'solicitada'
             and user_id in (select id from tests.ids where k ~ '^c[2-8]$') loop
    perform public.admin_register_registration_payment(r.id, 'efectivo');
    perform public.admin_approve_registration(r.id);
  end loop;
end $$;
select tests.ok('8 clientes activos', (select count(*) from public.clients where status = 'activa') = 8);
select tests.lives('Admin rechaza la solicitud del atacante',
  format('select public.admin_reject_registration(%L, ''Datos no válidos'')', (select id from public.registration_requests where user_id = tests.id('attacker'))));
select tests.ok('Panel del admin devuelve estadísticas',
  (public.admin_dashboard_stats() ->> 'active_clients')::int = 8);
select tests.throws('Admin no puede insertar pagos de inscripción sin la función (evita duplicados/estado)',
  format('insert into public.payments (client_id, registration_request_id, concept, amount_crc, method, recorded_by) select %L, id, ''inscripcion'', 2000, ''efectivo'', %L from public.registration_requests where user_id = %L', tests.id('c2'), tests.id('admin'), tests.id('c2')));
select tests.lives('Admin registra inscripción de un cliente creado directamente (sin solicitud)',
  format('insert into public.payments (client_id, concept, amount_crc, method, recorded_by) values (%L, ''inscripcion'', 2000, ''efectivo'', %L)', tests.id('c3'), tests.id('admin')));
select tests.lives('Admin registra pago de una sesión',
  format('insert into public.payments (client_id, concept, amount_crc, method, recorded_by) values (%L, ''sesion'', 15000, ''efectivo'', %L)', tests.id('c2'), tests.id('admin')));

-- Rutina individual para c1 y asignación
insert into public.workout_templates (name, goal, category, work_s, rest_s, cycles, client_id, created_by)
values ('Boxeo técnico c1', 'Técnica de golpeo', 'boxeo', 60, 30, 3, tests.id('c1'), tests.id('admin'));
insert into public.workout_template_exercises (template_id, exercise_id, position, duration_s)
select t.id, e.id, row_number() over (order by e.name), 60
from public.workout_templates t, public.exercises e
where t.name = 'Boxeo técnico c1' and e.name in ('Jab-Cross', 'Gancho', 'Sentadillas');
insert into public.workout_assignments (template_id, client_id, assigned_by, scheduled_date)
select id, tests.id('c1'), tests.id('admin'), current_date from public.workout_templates where name = 'Boxeo técnico c1';
select tests.throws('Una rutina individual no se puede asignar a otro cliente',
  format('insert into public.workout_assignments (template_id, client_id) select id, %L from public.workout_templates where name = ''Boxeo técnico c1''', tests.id('c2')));
reset role;
select tests.ok('Asignar rutina genera notificación NUEVA RUTINA para c1',
  exists (select 1 from public.notifications where user_id = tests.id('c1') and kind = 'nueva_rutina'));

-- =====================================================================
-- CLIENTE ACTIVO c1: ve su rutina y entrena
-- =====================================================================
call tests.as_user('c1');
set role authenticated;
select tests.ok('c1 ve su rutina asignada', (select count(*) from public.workout_assignments) = 1);
select tests.ok('c1 ve los ejercicios de su rutina', (select count(*) from public.workout_template_exercises) = 3);
select tests.ok('c1 activo ve la biblioteca', (select count(*) from public.exercises) > 30);
select tests.ok('c1 no ve rutinas no asignadas (Circuito FARRACH)',
  not exists (select 1 from public.workout_templates where name = 'Circuito FARRACH'));
select tests.throws('c1 no puede crear rutinas',
  'insert into public.workout_templates (name, category) values (''Mi rutina'', ''boxeo'')');
update public.workout_templates set work_s = 5; -- RLS: 0 filas afectadas
select tests.throws('Intensidad EXTREMO bloqueada sin autorización del entrenador',
  format('select public.start_workout_session(%L, ''extremo'')', (select id from public.workout_assignments limit 1)));
select tests.lives('c1 inicia entrenamiento en intensidad FUERTE',
  format('select public.start_workout_session(%L, ''fuerte'')', (select id from public.workout_assignments limit 1)));
select tests.lives('c1 registra resultados',
  format('insert into public.exercise_results (session_id, exercise_id, set_number, reps, duration_s) select %L, exercise_id, 1, 20, 60 from public.workout_template_exercises',
         (select id from public.workout_sessions limit 1)));
select tests.lives('c1 finaliza el entrenamiento',
  format('select public.finish_workout_session(%L, ''completada'', 300, 3::smallint, 7::smallint)', (select id from public.workout_sessions limit 1)));
select tests.throws('No se puede cerrar dos veces la misma sesión',
  format('select public.finish_workout_session(%L, ''completada'', 300, 3::smallint)', (select id from public.workout_sessions limit 1)));
select tests.lives('c1 registra su peso corporal',
  format('insert into public.progress_records (client_id, body_weight_kg, recorded_by) values (%L, 78.5, %L)', tests.id('c1'), tests.id('c1')));
select tests.throws('c1 no puede registrar progreso a nombre de otro',
  format('insert into public.progress_records (client_id, body_weight_kg, recorded_by) values (%L, 70, %L)', tests.id('c2'), tests.id('c1')));
select tests.lives('c1 sube foto a su carpeta',
  format('insert into storage.objects (bucket_id, name) values (''progress-photos'', %L)', tests.id('c1') || '/2026-12-18.jpg'));
select tests.throws('c1 no puede subir fotos a la carpeta de otro cliente',
  format('insert into storage.objects (bucket_id, name) values (''progress-photos'', %L)', tests.id('c2') || '/x.jpg'));
select tests.throws('c1 no puede subir multimedia de ejercicios',
  'insert into storage.objects (bucket_id, name) values (''exercise-media'', ''x.mp4'')');
select tests.lives('c1 envía mensaje a su entrenador',
  format('insert into public.messages (conversation_id, sender_id, body) select id, %L, ''Hola coach'' from public.conversations', tests.id('c1')));
select tests.throws('c1 no puede suplantar al remitente',
  format('insert into public.messages (conversation_id, sender_id, body) select id, %L, ''Hola'' from public.conversations', tests.id('admin')));
reset role;
select tests.ok('c1 no pudo modificar su rutina', (select work_s from public.workout_templates where name = 'Boxeo técnico c1') = 60);
select tests.ok('Sesión registrada como completada con 3 ciclos',
  (select status = 'completada' and cycles_completed = 3 from public.workout_sessions where client_id = tests.id('c1')));
select tests.ok('Mensaje del cliente notifica al admin',
  exists (select 1 from public.notifications where user_id = tests.id('admin') and kind = 'mensaje'));

-- =====================================================================
-- PRIVACIDAD ENTRE CLIENTES: c2 intenta leer datos de c1
-- =====================================================================
call tests.as_user('c2');
set role authenticated;
select tests.ok('c2 no ve la rutina de c1', (select count(*) from public.workout_templates) = 0);
select tests.ok('c2 no ve las asignaciones de c1', (select count(*) from public.workout_assignments) = 0);
select tests.ok('c2 no ve sesiones ajenas', (select count(*) from public.workout_sessions) = 0);
select tests.ok('c2 no ve resultados ajenos', (select count(*) from public.exercise_results) = 0);
select tests.ok('c2 no ve el progreso ajeno', (select count(*) from public.progress_records) = 0);
select tests.ok('c2 no ve fotos ajenas', (select count(*) from storage.objects where bucket_id = 'progress-photos') = 0);
select tests.ok('c2 solo ve su conversación', (select count(*) from public.conversations) = 1);
select tests.ok('c2 no ve mensajes de c1', (select count(*) from public.messages) = 0);
select tests.ok('c2 solo ve sus pagos', (select bool_and(client_id = tests.id('c2')) from public.payments));
select tests.ok('c2 solo ve sus notificaciones', (select bool_and(user_id = tests.id('c2')) from public.notifications));
select tests.ok('c2 no ve el expediente de c1', (select count(*) from public.clients) = 1);
reset role;
do $$
declare v_conv uuid := (select id from public.conversations where client_id = tests.id('c1'));
begin
  perform set_config('request.jwt.claim.sub', tests.id('c2')::text, false);
  set local role authenticated;
  begin
    insert into public.messages (conversation_id, sender_id, body) values (v_conv, tests.id('c2'), 'hola');
    perform tests.ok('c2 bloqueado al escribir en conversación de c1 con id real', false, 'se insertó');
  exception when others then
    perform tests.ok('c2 bloqueado al escribir en conversación de c1 con id real', true, sqlerrm);
  end;
  reset role;
end $$;

-- =====================================================================
-- RESERVAS: grupos de máximo 6 personas
-- =====================================================================
call tests.as_user('admin');
set role authenticated;
select tests.throws('No se puede crear un grupo de 7 personas',
  'insert into public.training_appointments (title, mode, starts_at, ends_at, capacity) values (''Grupo grande'', ''grupal'', now() + interval ''2 days'', now() + interval ''2 days 1 hour'', 7)');
select tests.throws('Una sesión individual no puede tener capacidad 2',
  'insert into public.training_appointments (title, mode, starts_at, ends_at, capacity) values (''1:1'', ''individual'', now() + interval ''2 days'', now() + interval ''2 days 1 hour'', 2)');
insert into public.training_appointments (title, mode, category, starts_at, ends_at, capacity, created_by)
values ('Boxeo grupal', 'grupal', 'boxeo', now() + interval '2 days', now() + interval '2 days 1 hour', 6, tests.id('admin')),
       ('Sesión 1:1 c3', 'individual', 'fuerza', now() + interval '3 days', now() + interval '3 days 1 hour', 1, tests.id('admin')),
       ('Mañana temprano', 'grupal', 'hiit', now() + interval '2 hours', now() + interval '3 hours', 6, tests.id('admin'));
update public.training_appointments set client_id = tests.id('c3') where title = 'Sesión 1:1 c3';
reset role;
insert into tests.ids select 'ap_grupal', id from public.training_appointments where title = 'Boxeo grupal';

do $$
declare k text; v_ap uuid := (select id from public.training_appointments where title = 'Boxeo grupal');
begin
  foreach k in array array['c1','c2','c3','c4','c5','c6'] loop
    perform set_config('request.jwt.claim.sub', tests.id(k)::text, false);
    set local role authenticated;
    perform public.book_appointment(v_ap);
    reset role;
  end loop;
  perform tests.ok('6 reservas aceptadas en el grupo', true);
exception when others then
  perform tests.ok('6 reservas aceptadas en el grupo', false, sqlerrm);
end $$;

call tests.as_user('c7');
set role authenticated;
select tests.throws('La 7.ª reserva se rechaza (grupo completo)',
  format('select public.book_appointment(%L)', (select id from public.training_appointments where title = 'Boxeo grupal')));
select tests.ok('Disponibilidad muestra 6/6 sin exponer a otros clientes',
  (select taken = 6 and capacity = 6 and my_booking_id is null
     from public.appointment_availability(now(), now() + interval '7 days') where title = 'Boxeo grupal'));
select tests.ok('c7 no ve las reservas de otros', (select count(*) from public.appointment_bookings) = 0);
select tests.ok('c7 no ve la sesión individual de c3',
  not exists (select 1 from public.appointment_availability(now(), now() + interval '7 days') where title = 'Sesión 1:1 c3'));
select tests.throws('c7 no puede reservar la sesión individual de c3',
  format('select public.book_appointment(%L)', (select id from public.training_appointments where title = 'Sesión 1:1 c3')) );
select tests.throws('c7 no puede insertar reservas directamente (salta la función)',
  format('insert into public.appointment_bookings (appointment_id, client_id, status) values (%L, %L, ''confirmada'')',
         (select id from public.training_appointments where title = 'Mañana temprano'), tests.id('c7')));
select tests.lives('c7 reserva una sesión con plazas',
  format('select public.book_appointment(%L)', (select id from public.training_appointments where title = 'Mañana temprano')));
select tests.throws('c7 no puede cancelar con menos de 12 h de antelación',
  format('select public.cancel_my_booking(%L)', (select id from public.appointment_bookings limit 1)));
reset role;

call tests.as_user('c1');
set role authenticated;
select tests.lives('c1 cancela su reserva con antelación suficiente',
  format('select public.cancel_my_booking(%L)', (select id from public.appointment_bookings where status = 'solicitada' limit 1)));
reset role;
call tests.as_user('c7');
set role authenticated;
select tests.lives('c7 ocupa la plaza liberada',
  format('select public.book_appointment(%L)', (select id from public.training_appointments where title = 'Boxeo grupal')));
reset role;

call tests.as_user('admin');
set role authenticated;
select tests.throws('No se puede reducir la capacidad por debajo de las plazas ocupadas',
  'update public.training_appointments set capacity = 3 where title = ''Boxeo grupal''');
select tests.lives('Admin confirma una reserva',
  format('select public.admin_set_booking_status(%L, ''confirmada'')',
    (select id from public.appointment_bookings where client_id = tests.id('c2') limit 1)));
select tests.lives('Admin registra asistencia',
  format('select public.admin_set_booking_status(%L, ''asistio'')',
    (select id from public.appointment_bookings where client_id = tests.id('c2') limit 1)));
select tests.lives('Admin cancela la sesión completa',
  format('select public.admin_cancel_appointment(%L)', (select id from public.training_appointments where title = 'Mañana temprano')));
select tests.lives('Admin suspende a c8', format('select public.admin_set_client_status(%L, ''suspendida'')', tests.id('c8')));
select tests.ok('Admin lee mensajes de c1', (select count(*) from public.messages) >= 1);
select tests.ok('admin_send_notification llega a los clientes activos',
  public.admin_send_notification('HOY ENTRENAS', 'Consulta tu sesión programada.') = 7);
reset role;
select tests.ok('Confirmar reserva notifica RESERVA CONFIRMADA',
  exists (select 1 from public.notifications where user_id = tests.id('c2') and title = 'RESERVA CONFIRMADA'));
select tests.ok('Cancelar sesión notifica a c7',
  exists (select 1 from public.notifications where user_id = tests.id('c7') and title = 'SESIÓN CANCELADA'));

-- Cliente suspendido pierde el acceso al contenido
call tests.as_user('c8');
set role authenticated;
select tests.ok('Cliente suspendido no ve ejercicios', (select count(*) from public.exercises) = 0);
select tests.throws('Cliente suspendido no puede reservar',
  format('select public.book_appointment(%L)', tests.id('ap_grupal')));
reset role;

-- =====================================================================
-- ANÓNIMO (sin sesión) y eliminación de cuenta
-- =====================================================================
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select tests.ok('Anónimo lee la cuota de inscripción ₡2.000',
  (select registration_fee_crc from public.business_settings) = 2000);
select tests.throws('Anónimo no lee perfiles', 'select * from public.profiles');
select tests.throws('Anónimo no lee pagos', 'select * from public.payments');
select tests.throws('Anónimo no ejecuta funciones de administración', 'select public.admin_dashboard_stats()');
select tests.lives('Anónimo puede solicitar eliminación desde la web',
  'select public.request_account_deletion_public(''cliente5@farrach.test'', ''Ya no entreno'')');
select tests.throws('Correo inválido rechazado', 'select public.request_account_deletion_public(''no-es-correo'')');
reset role;

call tests.as_user('c4');
set role authenticated;
select tests.lives('Cliente solicita eliminar su cuenta desde la app', 'select public.request_my_account_deletion(''Motivo personal'')');
select tests.ok('Cliente ve solo su solicitud de eliminación', (select count(*) from public.account_deletion_requests) = 1);
reset role;
call tests.as_user('admin');
set role authenticated;
select tests.ok('Admin ve las solicitudes de eliminación', (select count(*) from public.account_deletion_requests) = 2);
reset role;

-- Eliminación definitiva (lo que hace la Edge Function admin-delete-account con service_role)
select tests.ok('Precondición: c1 tiene pagos registrados',
  (select count(*) from public.payments where client_id = tests.id('c1')) > 0);
create temp table _c1_pays as select id from public.payments where client_id = tests.id('c1');
delete from auth.users where id = tests.id('c1');
select tests.ok('Eliminar la cuenta borra perfil, expediente, sesiones y mensajes',
  not exists (select 1 from public.profiles where id = tests.id('c1'))
  and not exists (select 1 from public.clients where id = tests.id('c1'))
  and not exists (select 1 from public.workout_sessions where client_id = tests.id('c1'))
  and not exists (select 1 from public.conversations where client_id = tests.id('c1')));
select tests.ok('Los pagos se conservan anonimizados tras la eliminación',
  (select count(*) from public.payments p join _c1_pays x using (id) where p.client_id is null) = (select count(*) from _c1_pays));

-- ---------------------------------------------------------------------
-- Pago por SINPE: el cliente declara, el admin confirma
-- ---------------------------------------------------------------------
insert into auth.users (email, raw_user_meta_data)
values ('cliente9@farrach.test', '{"app":"clientes","full_name":"Cliente 9","phone":"88880009","age":30,"goal":"Mejorar técnica","experience":"Ninguna","modality":"individual","consent_data":true}');
insert into tests.ids select 'c9', id from auth.users where email = 'cliente9@farrach.test';

call tests.as_user('c9');
set role authenticated;
select tests.lives('Cliente declara su pago SINPE con referencia válida', 'select public.client_declare_payment(''SINPE 000123456'', ''Pago de inscripción'')');
select tests.ok('La declaración guarda la referencia y no cambia el estado',
  (select payment_reference = 'SINPE 000123456' and status = 'solicitada' from public.registration_requests where user_id = tests.id('c9')));
select tests.throws('Referencia demasiado corta rechazada', 'select public.client_declare_payment(''12'')');
select tests.throws('Referencia con caracteres raros rechazada', 'select public.client_declare_payment(''<script>1234</script>'')');
select tests.ok('Cliente no puede cambiar el estado de su solicitud directamente',
  not exists (select 1 from information_schema.table_privileges where grantee = 'authenticated' and table_name = 'registration_requests' and privilege_type = 'UPDATE'));
reset role;

call tests.as_user('c1');
set role authenticated;
select tests.throws('Cliente sin solicitud abierta no puede declarar pago', 'select public.client_declare_payment(''SINPE 999999'')');
reset role;

-- Declarar un pago NO confirma la inscripción
select tests.ok('Sin confirmación del admin la cuenta sigue pendiente',
  (select status from public.clients where id = tests.id('c9')) = 'pendiente');

-- Solo el admin confirma, tras comprobar el movimiento
call tests.as_user('admin');
set role authenticated;
select tests.ok('Admin ve la referencia declarada', (select count(*) from public.registration_requests where payment_reference = 'SINPE 000123456') = 1);
select tests.ok('Admin ve la notificación de pago declarado', (select count(*) from public.notifications where kind = 'pago_declarado') >= 1);
reset role;

call tests.as_user('c9');
set role authenticated;
select tests.throws('Cliente no puede registrar su propio pago como admin', 'select public.admin_register_registration_payment(''' || '00000000-0000-0000-0000-000000000000' || ''', ''sinpe_movil'', ''X'')');
reset role;

-- Anónimo no puede declarar pagos
set role anon;
select tests.throws('Anónimo no puede declarar pagos', 'select public.client_declare_payment(''SINPE 000111'')');
reset role;

-- =====================================================================
-- RESULTADO
-- =====================================================================
\o
\pset footer off
select n as "#", case when ok then 'OK  ' else 'FALLA' end as estado, name as prueba,
       left(detail, 70) as detalle
from tests.results order by n;

set client_min_messages = notice;
do $$
declare v_fail int := (select count(*) from tests.results where not ok);
        v_total int := (select count(*) from tests.results);
begin
  raise notice 'Pruebas: % · Superadas: % · Fallidas: %', v_total, v_total - v_fail, v_fail;
  if v_fail > 0 then raise exception '% prueba(s) fallida(s)', v_fail; end if;
end $$;
