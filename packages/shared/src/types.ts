/** Tipos de la base de datos (reflejan supabase/migrations). */
export type AppRole = 'admin' | 'client';
export type AccountStatus = 'pendiente' | 'activa' | 'suspendida';
export type RegistrationStatus =
  | 'solicitada' | 'pendiente_pago' | 'pago_registrado' | 'confirmada' | 'rechazada' | 'cancelada';
export type TrainingModality = 'individual' | 'grupal' | 'mixta';
export type PaymentConcept = 'inscripcion' | 'sesion' | 'paquete' | 'otro';
export type PaymentMethod = 'efectivo' | 'sinpe_movil' | 'transferencia' | 'tarjeta' | 'otro';
export type PaymentStatus = 'registrado' | 'anulado';
export type WorkoutCategory = 'boxeo' | 'fuerza' | 'hiit' | 'preparacion_fisica' | 'funcional';
export type TrainingLevel = 'inicial' | 'intermedio' | 'avanzado';
export type IntensityLevel = 'suave' | 'fuerte' | 'extremo';
export type AssignmentStatus = 'activa' | 'completada' | 'archivada';
export type SessionStatus = 'en_curso' | 'completada' | 'abandonada';
export type AppointmentMode = 'individual' | 'grupal';
export type AppointmentStatus = 'programada' | 'cancelada' | 'completada';
export type BookingStatus = 'solicitada' | 'confirmada' | 'cancelada' | 'asistio' | 'no_asistio';
export type DeletionStatus = 'pendiente' | 'en_proceso' | 'completada' | 'rechazada';

export type Profile = {
  id: string; full_name: string; email: string | null; phone: string | null;
  avatar_path: string | null; created_at: string; updated_at: string;
};

export type Client = {
  id: string; status: AccountStatus; age: number | null; goal: string | null; experience: string | null;
  modality: TrainingModality; level: TrainingLevel; max_intensity: IntensityLevel;
  medical_notes: string | null; trainer_notes: string | null;
  activated_at: string | null; suspended_at: string | null; created_at: string; updated_at: string;
};
export type ClientWithProfile = Client & { profile: Pick<Profile, 'full_name' | 'email' | 'phone'> | null };

export type IntensityPresets = Record<IntensityLevel, { work: number; rest: number }>;

export type BusinessSettings = {
  id: 1; business_name: string; slogan: string; registration_fee_crc: number; currency: 'CRC'; sinpe_number: string | null;
  max_group_size: number; booking_cancel_hours: number;
  default_work_s: number; default_rest_s: number; default_cycles: number;
  intensity_presets: IntensityPresets;
  contact_email: string | null; contact_phone: string | null; whatsapp: string | null; address: string | null;
  privacy_policy_url: string | null; account_deletion_url: string | null; welcome_message: string; updated_at: string;
};

export type ServicePrice = {
  id: string; name: string; description: string | null; amount_crc: number;
  mode: AppointmentMode | null; is_active: boolean; sort_order: number; created_at: string;
};

export type ContentBlock = {
  id: string; key: string; title: string; body: string | null; image_path: string | null;
  is_visible: boolean; sort_order: number; updated_at: string;
};

export type RegistrationRequest = {
  id: string; user_id: string; full_name: string; email: string; phone: string; age: number;
  goal: string; experience: string | null; modality: TrainingModality; consent_data: boolean; consent_at: string;
  fee_crc: number; payment_reference: string | null; payment_note: string | null; payment_declared_at: string | null; status: RegistrationStatus; reviewed_by: string | null; reviewed_at: string | null;
  rejection_reason: string | null; created_at: string; updated_at: string;
};

export type Payment = {
  id: string; client_id: string | null; registration_request_id: string | null; concept: PaymentConcept;
  amount_crc: number; method: PaymentMethod; reference: string | null; paid_at: string; status: PaymentStatus;
  notes: string | null; recorded_by: string; voided_by: string | null; voided_at: string | null; created_at: string;
};

export type ExerciseCategory = { id: string; slug: string; name: string; workout_category: WorkoutCategory; sort_order: number };

export type Exercise = {
  id: string; category_id: string; name: string; description: string | null; instructions: string | null;
  common_errors: string | null; image_path: string | null; video_path: string | null;
  default_sets: number | null; default_reps: number | null; default_weight_kg: number | null;
  default_duration_s: number | null; default_rest_s: number | null; level: TrainingLevel;
  notes: string | null; is_published: boolean; created_at: string; updated_at: string;
};

export type WorkoutTemplate = {
  id: string; name: string; goal: string | null; category: WorkoutCategory; level: TrainingLevel;
  description: string | null; cover_path: string | null; work_s: number; rest_s: number; cycles: number;
  prep_s: number; allow_skip: boolean; client_id: string | null; is_archived: boolean;
  created_by: string | null; created_at: string; updated_at: string;
};

export type WorkoutTemplateExercise = {
  id: string; template_id: string; exercise_id: string; position: number; sets: number | null;
  reps: number | null; weight_kg: number | null; duration_s: number | null; rest_s: number | null;
  instructions: string | null; video_path: string | null;
};
export type TemplateExerciseWithExercise = WorkoutTemplateExercise & { exercise: Exercise };

export type WorkoutAssignment = {
  id: string; template_id: string; client_id: string; scheduled_date: string | null; status: AssignmentStatus;
  work_s: number | null; rest_s: number | null; cycles: number | null; coach_notes: string | null;
  assigned_by: string | null; assigned_at: string; updated_at: string;
};
export type AssignmentWithTemplate = WorkoutAssignment & {
  template: WorkoutTemplate & { exercises: TemplateExerciseWithExercise[] };
};

export type WorkoutSession = {
  id: string; client_id: string; assignment_id: string | null; template_id: string | null;
  intensity: IntensityLevel; status: SessionStatus; started_at: string; finished_at: string | null;
  total_seconds: number | null; cycles_completed: number | null; rpe: number | null; notes: string | null;
};

export type ExerciseResult = {
  id: string; session_id: string; exercise_id: string; set_number: number; reps: number | null;
  weight_kg: number | null; duration_s: number | null; notes: string | null; created_at: string;
};

export type ProgressRecord = {
  id: string; client_id: string; recorded_on: string; body_weight_kg: number | null; body_fat_pct: number | null;
  chest_cm: number | null; waist_cm: number | null; hip_cm: number | null; arm_cm: number | null;
  thigh_cm: number | null; test_name: string | null; test_value: number | null; test_unit: string | null;
  notes: string | null; recorded_by: string | null; created_at: string;
};

export type ProgressPhoto = {
  id: string; client_id: string; storage_path: string; taken_on: string; note: string | null; created_at: string;
};

export type TrainingAppointment = {
  id: string; title: string; mode: AppointmentMode; category: WorkoutCategory | null; starts_at: string;
  ends_at: string; capacity: number; client_id: string | null; location: string | null; notes: string | null;
  status: AppointmentStatus; created_by: string | null; created_at: string; updated_at: string;
};

export type AppointmentBooking = {
  id: string; appointment_id: string; client_id: string; status: BookingStatus;
  created_at: string; updated_at: string; cancelled_at: string | null;
};

export type AvailabilityRow = {
  id: string; title: string; mode: AppointmentMode; category: WorkoutCategory | null; starts_at: string;
  ends_at: string; capacity: number; taken: number; location: string | null;
  my_booking_id: string | null; my_booking_status: BookingStatus | null;
};

export type Conversation = { id: string; client_id: string; last_message_at: string | null; created_at: string };
export type Message = {
  id: string; conversation_id: string; sender_id: string; body: string; created_at: string; read_at: string | null;
};

export type AppNotification = {
  id: string; user_id: string; kind: string; title: string; body: string;
  data: Record<string, unknown>; read_at: string | null; created_at: string;
};

export type AccountDeletionRequest = {
  id: string; user_id: string | null; email: string; reason: string | null; source: 'app' | 'web';
  status: DeletionStatus; admin_notes: string | null; processed_by: string | null; processed_at: string | null;
  created_at: string;
};

export type DashboardStats = {
  total_clients: number; active_clients: number; open_requests: number; pending_payments: number;
  payments_month_crc: number; payments_month_count: number; upcoming_appointments: number;
  today_appointments: number; today_bookings: number; pending_bookings: number; active_assignments: number;
  sessions_completed_7d: number; unread_messages: number; pending_deletions: number;
};
