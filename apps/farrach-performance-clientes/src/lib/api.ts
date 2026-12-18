import {
  must, todayCR, uploadFromUri,
  type AppNotification, type AppointmentBooking, type AssignmentWithTemplate, type AvailabilityRow,
  type BusinessSettings, type Client, type ContentBlock, type Conversation, type Exercise, type ExerciseCategory,
  type FarrachClient, type IntensityLevel, type Message, type ProgressPhoto, type ProgressRecord,
  type RegistrationRequest, type SessionStatus, type TrainingAppointment, type TrainingModality,
  type WorkoutCategory, type WorkoutSession,
} from '@farrach/shared';

/** Acceso a datos de la app de CLIENTES. RLS limita todo a la cuenta propia. */
export function clientApi(db: FarrachClient, userId: string) {
  const ASSIGNMENT_SELECT =
    '*, template:workout_templates(*, exercises:workout_template_exercises(*, exercise:exercises(*)))';

  const sortExercises = (rows: AssignmentWithTemplate[]) => {
    for (const a of rows) a.template?.exercises?.sort((x, y) => x.position - y.position);
    return rows.filter((a) => a.template);
  };

  return {
    async settings() {
      return must<BusinessSettings>(await db.from('business_settings').select('*').eq('id', 1).single());
    },
    async contentBlocks() {
      return must<ContentBlock[]>(await db.from('content_blocks').select('*').eq('is_visible', true).order('sort_order'));
    },
    async me() {
      return must<Client | null>(await db.from('clients').select('*').eq('id', userId).maybeSingle());
    },
    async myRegistration() {
      return must<RegistrationRequest | null>(await db.from('registration_requests').select('*')
        .eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle());
    },
    /** El cliente DECLARA su pago SINPE; el administrador lo confirma después. */
    async declarePayment(reference: string, note: string) {
      must(await db.rpc('client_declare_payment', { p_reference: reference, p_note: note || null }));
    },
    async cancelRegistration() {
      must(await db.rpc('cancel_my_registration'));
    },
    async resubmitRegistration(f: { fullName: string; phone: string; age: number; goal: string; experience: string; modality: TrainingModality }) {
      must(await db.rpc('resubmit_registration', {
        p_full_name: f.fullName, p_phone: f.phone, p_age: f.age, p_goal: f.goal,
        p_experience: f.experience || null, p_modality: f.modality, p_consent: true,
      }));
    },

    // ---- Rutinas
    async assignments(category?: WorkoutCategory) {
      const rows = sortExercises(must<AssignmentWithTemplate[]>(await db.from('workout_assignments')
        .select(ASSIGNMENT_SELECT).eq('status', 'activa')
        .order('scheduled_date', { ascending: true, nullsFirst: false }).order('assigned_at', { ascending: false })));
      return category ? rows.filter((a) => a.template.category === category) : rows;
    },
    async assignment(id: string) {
      const rows = sortExercises([must<AssignmentWithTemplate>(await db.from('workout_assignments')
        .select(ASSIGNMENT_SELECT).eq('id', id).single())]);
      if (!rows[0]) throw new Error('Rutina no disponible');
      return rows[0];
    },
    /** Rutina del día: la programada para hoy, o la primera activa. */
    async todayAssignment() {
      const all = await this.assignments();
      const today = todayCR();
      return all.find((a) => a.scheduled_date === today) ?? all.find((a) => !a.scheduled_date || a.scheduled_date >= today) ?? all[0] ?? null;
    },
    async exercise(id: string) {
      return must<Exercise>(await db.from('exercises').select('*').eq('id', id).single());
    },
    async library(category: WorkoutCategory) {
      const cats = must<ExerciseCategory[]>(await db.from('exercise_categories').select('*').eq('workout_category', category));
      if (cats.length === 0) return [];
      return must<Exercise[]>(await db.from('exercises').select('*').in('category_id', cats.map((c) => c.id))
        .eq('is_published', true).order('name'));
    },

    // ---- Entrenamientos
    async startSession(assignmentId: string, intensity: IntensityLevel) {
      return must<string>(await db.rpc('start_workout_session', { p_assignment: assignmentId, p_intensity: intensity }));
    },
    async finishSession(sessionId: string, status: Exclude<SessionStatus, 'en_curso'>, totalSeconds: number, cycles: number, rpe?: number | null, notes?: string | null) {
      must(await db.rpc('finish_workout_session', {
        p_session: sessionId, p_status: status, p_total_seconds: Math.round(totalSeconds),
        p_cycles_completed: cycles, p_rpe: rpe ?? null, p_notes: notes ?? null,
      }));
    },
    async saveResults(sessionId: string, rows: { exercise_id: string; set_number: number; reps: number | null; weight_kg: number | null; duration_s: number | null }[]) {
      if (rows.length === 0) return;
      must(await db.from('exercise_results').insert(rows.map((r) => ({ ...r, session_id: sessionId }))));
    },
    async sessions(limit = 60) {
      return must<(WorkoutSession & { template: { name: string; category: WorkoutCategory } | null })[]>(
        await db.from('workout_sessions').select('*, template:workout_templates(name, category)')
          .order('started_at', { ascending: false }).limit(limit));
    },
    async liftHistory(limit = 200) {
      return must<{ weight_kg: number | null; reps: number | null; created_at: string; exercise: { name: string } | null }[]>(
        await db.from('exercise_results').select('weight_kg, reps, created_at, exercise:exercises(name)')
          .not('weight_kg', 'is', null).order('created_at', { ascending: false }).limit(limit));
    },

    // ---- Progreso
    async progress() {
      return must<ProgressRecord[]>(await db.from('progress_records').select('*').order('recorded_on', { ascending: false }));
    },
    async addProgress(r: Partial<ProgressRecord>) {
      must(await db.from('progress_records').insert({ ...r, client_id: userId, recorded_by: userId }));
    },
    async deleteProgress(id: string) {
      must(await db.from('progress_records').delete().eq('id', id));
    },
    async photos() {
      return must<ProgressPhoto[]>(await db.from('progress_photos').select('*').order('taken_on', { ascending: false }));
    },
    async uploadPhoto(uri: string, mime: string, note?: string) {
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
      const path = `${userId}/${Date.now()}.${ext}`;
      await uploadFromUri(db, 'progress-photos', path, uri, mime);
      const res = await db.from('progress_photos').insert({ client_id: userId, storage_path: path, note: note ?? null });
      if (res.error) {
        await db.storage.from('progress-photos').remove([path]);
        throw res.error;
      }
    },
    async deletePhoto(p: ProgressPhoto) {
      must(await db.from('progress_photos').delete().eq('id', p.id));
      await db.storage.from('progress-photos').remove([p.storage_path]);
    },

    // ---- Reservas
    async availability(from: Date, to: Date) {
      return must<AvailabilityRow[]>(await db.rpc('appointment_availability', { p_from: from.toISOString(), p_to: to.toISOString() }));
    },
    async myBookings() {
      return must<(AppointmentBooking & { appointment: TrainingAppointment })[]>(await db.from('appointment_bookings')
        .select('*, appointment:training_appointments(*)').order('created_at', { ascending: false }));
    },
    async book(appointmentId: string) {
      must(await db.rpc('book_appointment', { p_appointment: appointmentId }));
    },
    async cancelBooking(bookingId: string) {
      must(await db.rpc('cancel_my_booking', { p_booking: bookingId }));
    },

    // ---- Mensajes
    async conversation() {
      return must<Conversation | null>(await db.from('conversations').select('*').eq('client_id', userId).maybeSingle());
    },
    async messages(conversationId: string) {
      return must<Message[]>(await db.from('messages').select('*').eq('conversation_id', conversationId).order('created_at').limit(500));
    },
    async send(conversationId: string, body: string) {
      must(await db.from('messages').insert({ conversation_id: conversationId, sender_id: userId, body: body.trim() }));
    },
    async markRead(conversationId: string) {
      must(await db.rpc('mark_conversation_read', { p_conversation: conversationId }));
    },

    // ---- Notificaciones
    async notifications() {
      return must<AppNotification[]>(await db.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));
    },
    async unreadCount() {
      const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      return count ?? 0;
    },
    async markNotificationsRead() {
      must(await db.rpc('mark_notifications_read', { p_ids: null }));
    },

    // ---- Cuenta
    async updateProfile(fullName: string, phone: string) {
      must(await db.from('profiles').update({ full_name: fullName.trim(), phone: phone.trim() || null }).eq('id', userId));
    },
    async requestDeletion(reason: string) {
      must(await db.rpc('request_my_account_deletion', { p_reason: reason || null }));
    },
    async savePushToken(token: string) {
      must(await db.from('push_tokens').upsert({ token, user_id: userId, app: 'clientes', updated_at: new Date().toISOString() }));
    },
  };
}
export type ClientApi = ReturnType<typeof clientApi>;
