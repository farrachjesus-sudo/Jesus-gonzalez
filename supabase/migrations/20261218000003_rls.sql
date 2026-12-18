-- =====================================================================
-- FARRACH PERFORMANCE · Row Level Security y privilegios
-- Principio: denegar por defecto. Los clientes solo ven sus datos.
-- Las operaciones sensibles (estados, pagos, reservas) solo pasan por
-- funciones que validan permisos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Funciones internas: nadie las ejecuta desde la API
-- ---------------------------------------------------------------------
revoke all on function public.notify_user(uuid, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.notify_admins(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

-- Por defecto ninguna función es ejecutable por anon
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;

-- Funciones accesibles a usuarios autenticados (cada una valida permisos)
grant execute on function
  public.is_admin(),
  public.is_active_client(),
  public.admin_mark_registration_pending_payment(uuid),
  public.admin_register_registration_payment(uuid, public.payment_method, text, timestamptz, text),
  public.admin_approve_registration(uuid),
  public.admin_reject_registration(uuid, text),
  public.cancel_my_registration(),
  public.resubmit_registration(text, text, smallint, text, text, public.training_modality, boolean),
  public.admin_set_client_status(uuid, public.account_status),
  public.admin_void_payment(uuid, text),
  public.start_workout_session(uuid, public.intensity_level),
  public.finish_workout_session(uuid, public.session_status, integer, smallint, smallint, text),
  public.book_appointment(uuid),
  public.cancel_my_booking(uuid),
  public.admin_set_booking_status(uuid, public.booking_status),
  public.admin_add_booking(uuid, uuid),
  public.admin_cancel_appointment(uuid),
  public.appointment_availability(timestamptz, timestamptz),
  public.mark_conversation_read(uuid),
  public.mark_notifications_read(uuid[]),
  public.admin_send_notification(text, text, uuid),
  public.request_my_account_deletion(text),
  public.admin_update_deletion_request(uuid, public.deletion_status, text),
  public.admin_dashboard_stats()
to authenticated;

-- Página web pública de eliminación de cuenta
grant execute on function public.request_account_deletion_public(text, text) to anon, authenticated;

-- grant_admin y require_admin no se exponen
revoke all on function public.grant_admin(text) from authenticated;
revoke all on function public.require_admin() from authenticated;
-- Las funciones de disparador no deben llamarse por RPC
revoke all on function public.on_assignment_created() from authenticated;
revoke all on function public.check_assignment_template() from authenticated;
revoke all on function public.enforce_booking_capacity() from authenticated;
revoke all on function public.check_capacity_change() from authenticated;
revoke all on function public.on_message_created() from authenticated;

-- ---------------------------------------------------------------------
-- 2. Privilegios de tabla (además de RLS)
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.business_settings, public.service_prices, public.content_blocks to anon;

grant select on all tables in schema public to authenticated;
grant insert, update, delete on
  public.clients, public.service_prices, public.content_blocks,
  public.exercise_categories, public.exercises,
  public.workout_templates, public.workout_template_exercises, public.workout_assignments,
  public.training_appointments, public.appointment_bookings,
  public.progress_records, public.progress_photos, public.exercise_results,
  public.push_tokens, public.notifications, public.workout_sessions
to authenticated;
grant update on public.business_settings to authenticated;
grant insert on public.payments, public.messages, public.conversations to authenticated;
-- Perfil: solo columnas no sensibles
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 3. Activar RLS en todas las tablas
-- ---------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('alter table public.%I force row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. Políticas
-- ---------------------------------------------------------------------
-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- user_roles (solo lectura; se gestiona con grant_admin desde SQL)
create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- clients
create policy clients_select on public.clients for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy clients_admin_write on public.clients for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- business_settings / service_prices / content_blocks
create policy business_settings_read on public.business_settings for select to anon, authenticated
  using (true);
create policy business_settings_admin on public.business_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy service_prices_read on public.service_prices for select to anon, authenticated
  using (is_active or public.is_admin());
create policy service_prices_admin on public.service_prices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy content_blocks_read on public.content_blocks for select to anon, authenticated
  using (is_visible or public.is_admin());
create policy content_blocks_admin on public.content_blocks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- registration_requests (escritura solo mediante funciones)
create policy registration_requests_select on public.registration_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- payments (alta directa solo admin; anulación mediante función)
create policy payments_select on public.payments for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy payments_admin_insert on public.payments for insert to authenticated
  with check (public.is_admin() and recorded_by = auth.uid() and status = 'registrado'
              -- La inscripción ligada a una solicitud solo se registra con su función
              and (concept <> 'inscripcion' or registration_request_id is null));

-- exercise_categories / exercises
create policy exercise_categories_read on public.exercise_categories for select to authenticated
  using (true);
create policy exercise_categories_admin on public.exercise_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy exercises_read on public.exercises for select to authenticated
  using (public.is_admin() or (is_published and public.is_active_client()));
create policy exercises_admin on public.exercises for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- workout_templates: el cliente ve solo las rutinas que tiene asignadas
create policy workout_templates_read on public.workout_templates for select to authenticated
  using (
    public.is_admin() or (
      public.is_active_client() and exists (
        select 1 from public.workout_assignments a
         where a.template_id = workout_templates.id and a.client_id = auth.uid()
      )
    )
  );
create policy workout_templates_admin on public.workout_templates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy wte_read on public.workout_template_exercises for select to authenticated
  using (
    public.is_admin() or (
      public.is_active_client() and exists (
        select 1 from public.workout_assignments a
         where a.template_id = workout_template_exercises.template_id and a.client_id = auth.uid()
      )
    )
  );
create policy wte_admin on public.workout_template_exercises for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- workout_assignments
create policy workout_assignments_read on public.workout_assignments for select to authenticated
  using (public.is_admin() or (client_id = auth.uid() and public.is_active_client()));
create policy workout_assignments_admin on public.workout_assignments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- workout_sessions (alta/cierre mediante funciones)
create policy workout_sessions_read on public.workout_sessions for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy workout_sessions_admin on public.workout_sessions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- exercise_results
create policy exercise_results_read on public.exercise_results for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.workout_sessions s
       where s.id = exercise_results.session_id and s.client_id = auth.uid()
    )
  );
create policy exercise_results_client_insert on public.exercise_results for insert to authenticated
  with check (
    public.is_active_client() and exists (
      select 1 from public.workout_sessions s
       where s.id = exercise_results.session_id and s.client_id = auth.uid()
         and (s.status = 'en_curso' or s.finished_at > now() - interval '1 day')
    )
  );
create policy exercise_results_admin on public.exercise_results for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- progress_records
create policy progress_records_read on public.progress_records for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy progress_records_client_insert on public.progress_records for insert to authenticated
  with check (client_id = auth.uid() and recorded_by = auth.uid() and public.is_active_client());
create policy progress_records_client_delete on public.progress_records for delete to authenticated
  using (client_id = auth.uid() and recorded_by = auth.uid());
create policy progress_records_admin on public.progress_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- progress_photos
create policy progress_photos_read on public.progress_photos for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy progress_photos_client_insert on public.progress_photos for insert to authenticated
  with check (client_id = auth.uid() and public.is_active_client());
create policy progress_photos_delete on public.progress_photos for delete to authenticated
  using (client_id = auth.uid() or public.is_admin());

-- training_appointments: el cliente ve sesiones disponibles para él o reservadas por él
create policy training_appointments_read on public.training_appointments for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.appointment_bookings b
                where b.appointment_id = training_appointments.id and b.client_id = auth.uid())
    or (public.is_active_client() and status = 'programada'
        and (client_id is null or client_id = auth.uid()))
  );
create policy training_appointments_admin on public.training_appointments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- appointment_bookings (cliente: solo mediante book_appointment / cancel_my_booking)
create policy appointment_bookings_read on public.appointment_bookings for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy appointment_bookings_admin on public.appointment_bookings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- conversations / messages
create policy conversations_read on public.conversations for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy conversations_admin_insert on public.conversations for insert to authenticated
  with check (public.is_admin());

create policy messages_read on public.messages for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.conversations c
       where c.id = messages.conversation_id and c.client_id = auth.uid()
    )
  );
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid() and read_at is null and (
      public.is_admin() or (
        public.is_active_client() and exists (
          select 1 from public.conversations c
           where c.id = messages.conversation_id and c.client_id = auth.uid()
        )
      )
    )
  );

-- notifications
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());
create policy notifications_admin_read on public.notifications for select to authenticated
  using (public.is_admin());

-- push_tokens
create policy push_tokens_own on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- account_deletion_requests (alta mediante funciones)
create policy deletion_requests_read on public.account_deletion_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Sincronización en tiempo real entre las dos apps
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table
  public.workout_assignments, public.workout_templates, public.workout_template_exercises,
  public.messages, public.notifications,
  public.appointment_bookings, public.training_appointments,
  public.registration_requests, public.workout_sessions, public.clients;
