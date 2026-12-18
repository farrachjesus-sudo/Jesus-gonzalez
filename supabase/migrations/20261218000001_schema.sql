-- =====================================================================
-- FARRACH PERFORMANCE · Esquema principal
-- Base de datos compartida por:
--   * FARRACH PERFORMANCE (clientes)  -> com.farrachperformance.app
--   * FARRACH PERFORMANCE ADMIN       -> com.farrachperformance.admin
-- La seguridad real vive aquí (RLS + funciones), no en las apps.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.app_role as enum ('admin', 'client');

create type public.account_status as enum ('pendiente', 'activa', 'suspendida');

create type public.registration_status as enum (
  'solicitada', 'pendiente_pago', 'pago_registrado', 'confirmada', 'rechazada', 'cancelada'
);

create type public.training_modality as enum ('individual', 'grupal', 'mixta');

create type public.payment_concept as enum ('inscripcion', 'sesion', 'paquete', 'otro');
create type public.payment_method as enum ('efectivo', 'sinpe_movil', 'transferencia', 'tarjeta', 'otro');
create type public.payment_status as enum ('registrado', 'anulado');

create type public.workout_category as enum ('boxeo', 'fuerza', 'hiit', 'preparacion_fisica', 'funcional');
create type public.training_level as enum ('inicial', 'intermedio', 'avanzado');
create type public.intensity_level as enum ('suave', 'fuerte', 'extremo');

create type public.assignment_status as enum ('activa', 'completada', 'archivada');
create type public.session_status as enum ('en_curso', 'completada', 'abandonada');

create type public.appointment_mode as enum ('individual', 'grupal');
create type public.appointment_status as enum ('programada', 'cancelada', 'completada');
create type public.booking_status as enum ('solicitada', 'confirmada', 'cancelada', 'asistio', 'no_asistio');

create type public.deletion_status as enum ('pendiente', 'en_proceso', 'completada', 'rechazada');

-- ---------------------------------------------------------------------
-- Utilidad: updated_at
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Perfiles y roles
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  email       text,
  phone       text check (phone is null or char_length(phone) <= 30),
  avatar_path text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create table public.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Expediente deportivo del cliente (1:1 con profiles)
create table public.clients (
  id              uuid primary key references public.profiles (id) on delete cascade,
  status          public.account_status not null default 'pendiente',
  age             smallint check (age is null or age between 12 and 100),
  goal            text check (goal is null or char_length(goal) <= 500),
  experience      text check (experience is null or char_length(experience) <= 500),
  modality        public.training_modality not null default 'individual',
  level           public.training_level not null default 'inicial',
  -- Intensidad máxima autorizada por el entrenador (seguridad)
  max_intensity   public.intensity_level not null default 'fuerte',
  medical_notes   text check (medical_notes is null or char_length(medical_notes) <= 2000),
  trainer_notes   text check (trainer_notes is null or char_length(trainer_notes) <= 4000),
  activated_at    timestamptz,
  suspended_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index clients_status_idx on public.clients (status);
create trigger clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Configuración del negocio (fila única)
-- ---------------------------------------------------------------------
create table public.business_settings (
  id                    smallint primary key default 1 check (id = 1),
  business_name         text not null default 'FARRACH PERFORMANCE',
  slogan                text not null default 'STRENGTH · CONTROL · PERFORMANCE',
  registration_fee_crc  integer not null default 2000 check (registration_fee_crc >= 0),
  currency              text not null default 'CRC' check (currency = 'CRC'),
  max_group_size        smallint not null default 6 check (max_group_size between 2 and 6),
  booking_cancel_hours  smallint not null default 12 check (booking_cancel_hours between 0 and 168),
  -- Valores por defecto del cronómetro
  default_work_s        smallint not null default 60 check (default_work_s between 5 and 900),
  default_rest_s        smallint not null default 30 check (default_rest_s between 0 and 600),
  default_cycles        smallint not null default 3 check (default_cycles between 1 and 30),
  -- Multiplicadores de intensidad aplicados sobre trabajo / descanso.
  -- Se limitan en la app a rangos seguros.
  intensity_presets     jsonb not null default
    '{"suave":{"work":0.75,"rest":1.5},"fuerte":{"work":1.0,"rest":1.0},"extremo":{"work":1.0,"rest":0.66}}'::jsonb,
  contact_email         text,
  contact_phone         text,
  whatsapp              text,
  address               text,
  privacy_policy_url    text,
  account_deletion_url  text,
  welcome_message       text not null default 'ENTRENA CON PROPÓSITO.',
  updated_at            timestamptz not null default now()
);
insert into public.business_settings (id) values (1);
create trigger business_settings_touch before update on public.business_settings
  for each row execute function public.touch_updated_at();

-- Precios configurables de servicios presenciales
create table public.service_prices (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  description text check (description is null or char_length(description) <= 1000),
  amount_crc  integer not null check (amount_crc >= 0),
  mode        public.appointment_mode,
  is_active   boolean not null default true,
  sort_order  smallint not null default 0,
  created_at  timestamptz not null default now()
);

-- Contenido visible para clientes (mensajes, avisos, bloques de inicio)
create table public.content_blocks (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique check (key ~ '^[a-z0-9_]{2,60}$'),
  title       text not null check (char_length(title) <= 160),
  body        text check (body is null or char_length(body) <= 4000),
  image_path  text,
  is_visible  boolean not null default true,
  sort_order  smallint not null default 0,
  updated_at  timestamptz not null default now()
);
create trigger content_blocks_touch before update on public.content_blocks
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Inscripciones y pagos
-- ---------------------------------------------------------------------
create table public.registration_requests (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  full_name         text not null check (char_length(full_name) between 3 and 120),
  email             text not null check (char_length(email) <= 254),
  phone             text not null check (char_length(phone) between 8 and 30),
  age               smallint not null check (age between 12 and 100),
  goal              text not null check (char_length(goal) between 2 and 500),
  experience        text check (experience is null or char_length(experience) <= 500),
  modality          public.training_modality not null default 'individual',
  consent_data      boolean not null check (consent_data = true),
  consent_at        timestamptz not null default now(),
  fee_crc           integer not null check (fee_crc >= 0),
  status            public.registration_status not null default 'solicitada',
  reviewed_by       uuid references public.profiles (id) on delete set null,
  reviewed_at       timestamptz,
  rejection_reason  text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index registration_requests_status_idx on public.registration_requests (status, created_at desc);
create index registration_requests_user_idx on public.registration_requests (user_id);
-- Solo una solicitud abierta por persona
create unique index registration_requests_one_open
  on public.registration_requests (user_id)
  where status in ('solicitada', 'pendiente_pago', 'pago_registrado');
create trigger registration_requests_touch before update on public.registration_requests
  for each row execute function public.touch_updated_at();

create table public.payments (
  id                       uuid primary key default gen_random_uuid(),
  -- Al eliminar una cuenta el pago se conserva anonimizado (registro contable).
  client_id                uuid references public.profiles (id) on delete set null,
  registration_request_id  uuid references public.registration_requests (id) on delete set null,
  concept                  public.payment_concept not null,
  amount_crc               integer not null check (amount_crc > 0),
  method                   public.payment_method not null,
  reference                text check (reference is null or char_length(reference) <= 120),
  paid_at                  timestamptz not null default now(),
  status                   public.payment_status not null default 'registrado',
  notes                    text check (notes is null or char_length(notes) <= 500),
  recorded_by              uuid not null references public.profiles (id) on delete restrict,
  voided_by                uuid references public.profiles (id) on delete set null,
  voided_at                timestamptz,
  created_at               timestamptz not null default now()
);
create index payments_client_idx on public.payments (client_id, paid_at desc);
create index payments_paid_at_idx on public.payments (paid_at desc);
-- Un único pago de inscripción vigente por solicitud
create unique index payments_one_registration_fee
  on public.payments (registration_request_id)
  where concept = 'inscripcion' and status = 'registrado';

-- ---------------------------------------------------------------------
-- Biblioteca de ejercicios
-- ---------------------------------------------------------------------
create table public.exercise_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9_]{2,40}$'),
  name        text not null check (char_length(name) <= 80),
  workout_category public.workout_category not null,
  sort_order  smallint not null default 0
);

create table public.exercises (
  id                  uuid primary key default gen_random_uuid(),
  category_id         uuid not null references public.exercise_categories (id) on delete restrict,
  name                text not null check (char_length(name) between 2 and 120),
  description         text check (description is null or char_length(description) <= 1000),
  instructions        text check (instructions is null or char_length(instructions) <= 3000),
  common_errors       text check (common_errors is null or char_length(common_errors) <= 2000),
  image_path          text,
  video_path          text,
  default_sets        smallint check (default_sets is null or default_sets between 1 and 20),
  default_reps        smallint check (default_reps is null or default_reps between 1 and 200),
  default_weight_kg   numeric(6,2) check (default_weight_kg is null or default_weight_kg between 0 and 500),
  default_duration_s  smallint check (default_duration_s is null or default_duration_s between 5 and 900),
  default_rest_s      smallint check (default_rest_s is null or default_rest_s between 0 and 600),
  level               public.training_level not null default 'inicial',
  notes               text check (notes is null or char_length(notes) <= 1000),
  is_published        boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (category_id, name)
);
create index exercises_category_idx on public.exercises (category_id);
create trigger exercises_touch before update on public.exercises
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Rutinas (plantillas), ejercicios de la rutina y asignaciones
-- ---------------------------------------------------------------------
create table public.workout_templates (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (char_length(name) between 2 and 120),
  goal               text check (goal is null or char_length(goal) <= 300),
  category           public.workout_category not null,
  level              public.training_level not null default 'inicial',
  description        text check (description is null or char_length(description) <= 2000),
  cover_path         text,
  work_s             smallint not null default 60 check (work_s between 5 and 900),
  rest_s             smallint not null default 30 check (rest_s between 0 and 600),
  cycles             smallint not null default 3 check (cycles between 1 and 30),
  prep_s             smallint not null default 10 check (prep_s between 0 and 120),
  allow_skip         boolean not null default false,
  -- Si se indica, la rutina es individual para ese cliente
  client_id          uuid references public.clients (id) on delete cascade,
  is_archived        boolean not null default false,
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index workout_templates_client_idx on public.workout_templates (client_id);
create trigger workout_templates_touch before update on public.workout_templates
  for each row execute function public.touch_updated_at();

create table public.workout_template_exercises (
  id            uuid primary key default gen_random_uuid(),
  template_id   uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id   uuid not null references public.exercises (id) on delete restrict,
  position      smallint not null check (position between 1 and 100),
  sets          smallint check (sets is null or sets between 1 and 20),
  reps          smallint check (reps is null or reps between 1 and 200),
  weight_kg     numeric(6,2) check (weight_kg is null or weight_kg between 0 and 500),
  duration_s    smallint check (duration_s is null or duration_s between 5 and 900),
  rest_s        smallint check (rest_s is null or rest_s between 0 and 600),
  instructions  text check (instructions is null or char_length(instructions) <= 1000),
  video_path    text,
  unique (template_id, position) deferrable initially deferred
);
create index wte_template_idx on public.workout_template_exercises (template_id, position);

create table public.workout_assignments (
  id               uuid primary key default gen_random_uuid(),
  template_id      uuid not null references public.workout_templates (id) on delete cascade,
  client_id        uuid not null references public.clients (id) on delete cascade,
  scheduled_date   date,
  status           public.assignment_status not null default 'activa',
  -- Ajustes individuales del entrenador (null = usar la plantilla)
  work_s           smallint check (work_s is null or work_s between 5 and 900),
  rest_s           smallint check (rest_s is null or rest_s between 0 and 600),
  cycles           smallint check (cycles is null or cycles between 1 and 30),
  coach_notes      text check (coach_notes is null or char_length(coach_notes) <= 1000),
  assigned_by      uuid references public.profiles (id) on delete set null,
  assigned_at      timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index workout_assignments_client_idx on public.workout_assignments (client_id, status, scheduled_date);
create trigger workout_assignments_touch before update on public.workout_assignments
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Entrenamientos realizados y resultados
-- ---------------------------------------------------------------------
create table public.workout_sessions (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients (id) on delete cascade,
  assignment_id     uuid references public.workout_assignments (id) on delete set null,
  template_id       uuid references public.workout_templates (id) on delete set null,
  intensity         public.intensity_level not null default 'fuerte',
  status            public.session_status not null default 'en_curso',
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  total_seconds     integer check (total_seconds is null or total_seconds between 0 and 86400),
  cycles_completed  smallint check (cycles_completed is null or cycles_completed between 0 and 30),
  rpe               smallint check (rpe is null or rpe between 1 and 10),
  notes             text check (notes is null or char_length(notes) <= 1000),
  check (finished_at is null or finished_at >= started_at)
);
create index workout_sessions_client_idx on public.workout_sessions (client_id, started_at desc);

create table public.exercise_results (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete restrict,
  set_number   smallint not null default 1 check (set_number between 1 and 50),
  reps         smallint check (reps is null or reps between 0 and 500),
  weight_kg    numeric(6,2) check (weight_kg is null or weight_kg between 0 and 500),
  duration_s   smallint check (duration_s is null or duration_s between 0 and 3600),
  notes        text check (notes is null or char_length(notes) <= 500),
  created_at   timestamptz not null default now()
);
create index exercise_results_session_idx on public.exercise_results (session_id);

-- ---------------------------------------------------------------------
-- Progreso corporal y pruebas físicas
-- ---------------------------------------------------------------------
create table public.progress_records (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients (id) on delete cascade,
  recorded_on     date not null default current_date,
  body_weight_kg  numeric(5,2) check (body_weight_kg is null or body_weight_kg between 20 and 350),
  body_fat_pct    numeric(4,1) check (body_fat_pct is null or body_fat_pct between 2 and 70),
  chest_cm        numeric(5,1) check (chest_cm is null or chest_cm between 30 and 250),
  waist_cm        numeric(5,1) check (waist_cm is null or waist_cm between 30 and 250),
  hip_cm          numeric(5,1) check (hip_cm is null or hip_cm between 30 and 250),
  arm_cm          numeric(5,1) check (arm_cm is null or arm_cm between 10 and 100),
  thigh_cm        numeric(5,1) check (thigh_cm is null or thigh_cm between 20 and 150),
  test_name       text check (test_name is null or char_length(test_name) <= 120),
  test_value      numeric(10,2),
  test_unit       text check (test_unit is null or char_length(test_unit) <= 20),
  notes           text check (notes is null or char_length(notes) <= 1000),
  recorded_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index progress_records_client_idx on public.progress_records (client_id, recorded_on desc);

create table public.progress_photos (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients (id) on delete cascade,
  storage_path  text not null unique,
  taken_on      date not null default current_date,
  note          text check (note is null or char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  -- La foto debe estar en la carpeta del propio cliente
  check (storage_path like client_id::text || '/%')
);
create index progress_photos_client_idx on public.progress_photos (client_id, taken_on desc);

-- ---------------------------------------------------------------------
-- Calendario y reservas
-- ---------------------------------------------------------------------
create table public.training_appointments (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 2 and 120),
  mode         public.appointment_mode not null,
  category     public.workout_category,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  capacity     smallint not null check (capacity between 1 and 6),
  -- Para sesiones individuales reservadas a un cliente concreto (opcional)
  client_id    uuid references public.clients (id) on delete cascade,
  location     text check (location is null or char_length(location) <= 200),
  notes        text check (notes is null or char_length(notes) <= 1000),
  status       public.appointment_status not null default 'programada',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '6 hours'),
  check ((mode = 'individual' and capacity = 1) or (mode = 'grupal' and capacity between 2 and 6))
);
create index training_appointments_starts_idx on public.training_appointments (starts_at);
create trigger training_appointments_touch before update on public.training_appointments
  for each row execute function public.touch_updated_at();

create table public.appointment_bookings (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null references public.training_appointments (id) on delete cascade,
  client_id       uuid not null references public.clients (id) on delete cascade,
  status          public.booking_status not null default 'solicitada',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  cancelled_at    timestamptz,
  unique (appointment_id, client_id)
);
create index appointment_bookings_client_idx on public.appointment_bookings (client_id);
create trigger appointment_bookings_touch before update on public.appointment_bookings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Mensajería y notificaciones
-- ---------------------------------------------------------------------
create table public.conversations (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null unique references public.clients (id) on delete cascade,
  last_message_at  timestamptz,
  created_at       timestamptz not null default now()
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  body             text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at       timestamptz not null default now(),
  read_at          timestamptz
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind ~ '^[a-z_]{2,40}$'),
  title       text not null check (char_length(title) <= 120),
  body        text not null check (char_length(body) <= 500),
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.push_tokens (
  token       text primary key check (char_length(token) <= 200),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  app         text not null check (app in ('clientes', 'admin')),
  platform    text not null default 'android',
  updated_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- ---------------------------------------------------------------------
-- Solicitudes de eliminación de cuenta (requisito de Google Play)
-- ---------------------------------------------------------------------
create table public.account_deletion_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles (id) on delete set null,
  email         text not null check (char_length(email) between 3 and 254),
  reason        text check (reason is null or char_length(reason) <= 1000),
  source        text not null check (source in ('app', 'web')),
  status        public.deletion_status not null default 'pendiente',
  admin_notes   text check (admin_notes is null or char_length(admin_notes) <= 1000),
  processed_by  uuid references public.profiles (id) on delete set null,
  processed_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index account_deletion_requests_status_idx on public.account_deletion_requests (status, created_at);
