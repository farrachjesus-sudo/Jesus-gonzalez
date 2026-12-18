import {
  must, uploadFromUri,
  type AccountDeletionRequest, type AccountStatus, type AppointmentBooking, type AppointmentMode, type BookingStatus,
  type BusinessSettings, type Client, type ClientWithProfile, type ContentBlock, type Conversation, type DashboardStats,
  type DeletionStatus, type Exercise, type ExerciseCategory, type ExerciseResult, type FarrachClient, type IntensityLevel,
  type Message, type Payment, type PaymentConcept, type PaymentMethod, type ProgressPhoto, type ProgressRecord,
  type RegistrationRequest, type RegistrationStatus, type ServicePrice, type TrainingAppointment,
  type TrainingLevel, type WorkoutAssignment, type WorkoutCategory, type WorkoutSession, type WorkoutTemplate,
  type WorkoutTemplateExercise,
} from '@farrach/shared';

type Named = { profile: { full_name: string; email: string | null; phone: string | null } | null };
export type TemplateDraftExercise = Omit<WorkoutTemplateExercise, 'id' | 'template_id' | 'position'> & { key: string; exercise: Exercise };

/**
 * Operaciones de FARRACH PERFORMANCE ADMIN. Todas las escrituras son
 * validadas por la base de datos (RLS + is_admin()).
 */
export function adminApi(db: FarrachClient, adminId: string) {
  return {
    async stats() { return must<DashboardStats>(await db.rpc('admin_dashboard_stats')); },

    // ---- Clientes
    async clients() {
      return must<ClientWithProfile[]>(await db.from('clients').select('*, profile:profiles(full_name, email, phone)').order('created_at', { ascending: false }));
    },
    async client(id: string) {
      return must<ClientWithProfile>(await db.from('clients').select('*, profile:profiles(full_name, email, phone)').eq('id', id).single());
    },
    async updateClient(id: string, patch: Partial<Pick<Client, 'level' | 'max_intensity' | 'modality' | 'goal' | 'experience' | 'trainer_notes' | 'medical_notes' | 'age'>>) {
      must(await db.from('clients').update(patch).eq('id', id));
    },
    async updateClientProfile(id: string, fullName: string, phone: string | null) {
      must(await db.from('profiles').update({ full_name: fullName, phone }).eq('id', id));
    },
    async setClientStatus(id: string, status: AccountStatus) {
      must(await db.rpc('admin_set_client_status', { p_client: id, p_status: status }));
    },
    /** Alta directa: Edge Function con service_role en el servidor (invita por correo). */
    async createClient(input: { email: string; fullName: string; phone: string; age: number | null; goal: string; modality: string; activate: boolean }) {
      const { data, error } = await db.functions.invoke('admin-create-client', { body: input });
      if (error) {
        let msg = error.message;
        try { const ctx = (error as { context?: Response }).context; if (ctx) msg = ((await ctx.json()) as { error?: string }).error ?? msg; } catch { /* sin cuerpo */ }
        throw new Error(msg);
      }
      return data as { user_id: string };
    },

    // ---- Inscripciones
    async registrations(statuses?: RegistrationStatus[]) {
      let q = db.from('registration_requests').select('*').order('created_at', { ascending: false });
      if (statuses?.length) q = q.in('status', statuses);
      return must<RegistrationRequest[]>(await q);
    },
    async registration(id: string) { return must<RegistrationRequest>(await db.from('registration_requests').select('*').eq('id', id).single()); },
    async markPendingPayment(id: string) { must(await db.rpc('admin_mark_registration_pending_payment', { p_request: id })); },
    async registerRegistrationPayment(id: string, method: PaymentMethod, reference: string, paidAt: Date, notes: string) {
      return must<string>(await db.rpc('admin_register_registration_payment', {
        p_request: id, p_method: method, p_reference: reference || null, p_paid_at: paidAt.toISOString(), p_notes: notes || null,
      }));
    },
    async approveRegistration(id: string) { must(await db.rpc('admin_approve_registration', { p_request: id })); },
    async rejectRegistration(id: string, reason: string) { must(await db.rpc('admin_reject_registration', { p_request: id, p_reason: reason || null })); },

    // ---- Pagos
    async payments(clientId?: string) {
      let q = db.from('payments').select('*, profile:profiles!payments_client_id_fkey(full_name, email, phone)').order('paid_at', { ascending: false }).limit(300);
      if (clientId) q = q.eq('client_id', clientId);
      return must<(Payment & Named)[]>(await q);
    },
    async addPayment(p: { client_id: string; concept: Exclude<PaymentConcept, 'inscripcion'>; amount_crc: number; method: PaymentMethod; reference: string; notes: string; paid_at: Date }) {
      must(await db.from('payments').insert({
        client_id: p.client_id, concept: p.concept, amount_crc: p.amount_crc, method: p.method,
        reference: p.reference || null, notes: p.notes || null, paid_at: p.paid_at.toISOString(), recorded_by: adminId,
      }));
    },
    async voidPayment(id: string, reason: string) { must(await db.rpc('admin_void_payment', { p_payment: id, p_reason: reason })); },

    // ---- Ejercicios
    async categories() { return must<ExerciseCategory[]>(await db.from('exercise_categories').select('*').order('sort_order')); },
    async exercises() { return must<Exercise[]>(await db.from('exercises').select('*').order('name')); },
    async exercise(id: string) { return must<Exercise>(await db.from('exercises').select('*').eq('id', id).single()); },
    async saveExercise(e: Partial<Exercise> & { category_id: string; name: string }) {
      if (e.id) { const { id, created_at: _c, updated_at: _u, ...rest } = e; must(await db.from('exercises').update(rest).eq('id', id)); return id; }
      return must<{ id: string }>(await db.from('exercises').insert(e).select('id').single()).id;
    },
    async deleteExercise(id: string) { must(await db.from('exercises').delete().eq('id', id)); },

    // ---- Rutinas
    async templates() {
      return must<(WorkoutTemplate & { client: Named | null; exercises: { count: number }[] })[]>(await db.from('workout_templates')
        .select('*, client:clients(profile:profiles(full_name, email, phone)), exercises:workout_template_exercises(count)')
        .eq('is_archived', false).order('updated_at', { ascending: false }));
    },
    async template(id: string) {
      const t = must<WorkoutTemplate & { exercises: (WorkoutTemplateExercise & { exercise: Exercise })[] }>(await db.from('workout_templates')
        .select('*, exercises:workout_template_exercises(*, exercise:exercises(*))').eq('id', id).single());
      t.exercises.sort((a, b) => a.position - b.position);
      return t;
    },
    /** Guarda la rutina y sus ejercicios (orden incluido). */
    async saveTemplate(t: Partial<WorkoutTemplate> & { name: string; category: WorkoutCategory }, items: TemplateDraftExercise[]) {
      const fields = {
        name: t.name, goal: t.goal ?? null, category: t.category, level: t.level ?? 'inicial', description: t.description ?? null,
        cover_path: t.cover_path ?? null, work_s: t.work_s ?? 60, rest_s: t.rest_s ?? 30, cycles: t.cycles ?? 3, prep_s: t.prep_s ?? 10,
        allow_skip: t.allow_skip ?? false, client_id: t.client_id ?? null,
      };
      let id = t.id;
      if (id) must(await db.from('workout_templates').update(fields).eq('id', id));
      else id = must<{ id: string }>(await db.from('workout_templates').insert({ ...fields, created_by: adminId }).select('id').single()).id;
      must(await db.from('workout_template_exercises').delete().eq('template_id', id));
      if (items.length) {
        must(await db.from('workout_template_exercises').insert(items.map((x, i) => ({
          template_id: id, exercise_id: x.exercise_id, position: i + 1, sets: x.sets, reps: x.reps, weight_kg: x.weight_kg,
          duration_s: x.duration_s, rest_s: x.rest_s, instructions: x.instructions, video_path: x.video_path,
        }))));
      }
      return id!;
    },
    async archiveTemplate(id: string) { must(await db.from('workout_templates').update({ is_archived: true }).eq('id', id)); },
    async duplicateTemplate(id: string, clientId: string | null) {
      const t = await this.template(id);
      const { id: _i, created_at: _c, updated_at: _u, exercises, ...rest } = t;
      return this.saveTemplate({ ...rest, name: `${t.name} (copia)`, client_id: clientId },
        exercises.map((x) => ({ ...x, key: x.id })));
    },
    async assign(a: { template_id: string; client_id: string; scheduled_date: string | null; work_s: number | null; rest_s: number | null; cycles: number | null; coach_notes: string | null }) {
      must(await db.from('workout_assignments').insert({ ...a, assigned_by: adminId }));
    },
    async assignments(clientId: string) {
      return must<(WorkoutAssignment & { template: { name: string; category: WorkoutCategory } | null })[]>(await db.from('workout_assignments')
        .select('*, template:workout_templates(name, category)').eq('client_id', clientId).order('assigned_at', { ascending: false }));
    },
    async setAssignmentStatus(id: string, status: WorkoutAssignment['status']) { must(await db.from('workout_assignments').update({ status }).eq('id', id)); },

    // ---- Resultados y progreso
    async sessions(clientId: string) {
      return must<(WorkoutSession & { template: { name: string } | null; results: (ExerciseResult & { exercise: { name: string } | null })[] })[]>(
        await db.from('workout_sessions').select('*, template:workout_templates(name), results:exercise_results(*, exercise:exercises(name))')
          .eq('client_id', clientId).order('started_at', { ascending: false }).limit(50));
    },
    async recentSessions() {
      return must<(WorkoutSession & { template: { name: string } | null; client: Named | null })[]>(await db.from('workout_sessions')
        .select('*, template:workout_templates(name), client:clients(profile:profiles(full_name, email, phone))')
        .order('started_at', { ascending: false }).limit(30));
    },
    async progress(clientId: string) { return must<ProgressRecord[]>(await db.from('progress_records').select('*').eq('client_id', clientId).order('recorded_on', { ascending: false })); },
    async addProgress(clientId: string, r: Partial<ProgressRecord>) { must(await db.from('progress_records').insert({ ...r, client_id: clientId, recorded_by: adminId })); },
    async photos(clientId: string) { return must<ProgressPhoto[]>(await db.from('progress_photos').select('*').eq('client_id', clientId).order('taken_on', { ascending: false })); },

    // ---- Agenda y reservas
    async appointments(from: Date, to: Date) {
      return must<(TrainingAppointment & { bookings: AppointmentBooking[] })[]>(await db.from('training_appointments')
        .select('*, bookings:appointment_bookings(*)').gte('starts_at', from.toISOString()).lte('starts_at', to.toISOString()).order('starts_at'));
    },
    async appointment(id: string) {
      return must<TrainingAppointment & { bookings: (AppointmentBooking & { client: Named | null })[] }>(await db.from('training_appointments')
        .select('*, bookings:appointment_bookings(*, client:clients(profile:profiles(full_name, email, phone)))').eq('id', id).single());
    },
    async createAppointment(a: { title: string; mode: AppointmentMode; category: WorkoutCategory | null; starts_at: Date; ends_at: Date; capacity: number; client_id: string | null; location: string | null; notes: string | null }) {
      return must<{ id: string }>(await db.from('training_appointments').insert({
        ...a, starts_at: a.starts_at.toISOString(), ends_at: a.ends_at.toISOString(), created_by: adminId,
      }).select('id').single()).id;
    },
    async updateAppointment(id: string, patch: Partial<Pick<TrainingAppointment, 'title' | 'location' | 'notes' | 'capacity'>>) {
      must(await db.from('training_appointments').update(patch).eq('id', id));
    },
    async cancelAppointment(id: string) { must(await db.rpc('admin_cancel_appointment', { p_appointment: id })); },
    async completeAppointment(id: string) { must(await db.from('training_appointments').update({ status: 'completada' }).eq('id', id)); },
    async setBooking(id: string, status: BookingStatus) { must(await db.rpc('admin_set_booking_status', { p_booking: id, p_status: status })); },
    async addBooking(appointmentId: string, clientId: string) { must(await db.rpc('admin_add_booking', { p_appointment: appointmentId, p_client: clientId })); },

    // ---- Mensajes
    async conversations() {
      return must<(Conversation & { client: Named | null; messages: Message[] })[]>(await db.from('conversations')
        .select('*, client:clients(profile:profiles(full_name, email, phone)), messages(id, sender_id, read_at, body, created_at, conversation_id)')
        .order('last_message_at', { ascending: false, nullsFirst: false }).order('created_at', { foreignTable: 'messages', ascending: false }).limit(1, { foreignTable: 'messages' }));
    },
    async unreadByConversation() {
      const rows = must<{ conversation_id: string; sender_id: string }[]>(await db.from('messages').select('conversation_id, sender_id').is('read_at', null).neq('sender_id', adminId));
      const m = new Map<string, number>();
      for (const r of rows) m.set(r.conversation_id, (m.get(r.conversation_id) ?? 0) + 1);
      return m;
    },
    async conversationFor(clientId: string) {
      const c = must<Conversation | null>(await db.from('conversations').select('*').eq('client_id', clientId).maybeSingle());
      if (c) return c;
      return must<Conversation>(await db.from('conversations').insert({ client_id: clientId }).select('*').single());
    },
    async messages(conversationId: string) { return must<Message[]>(await db.from('messages').select('*').eq('conversation_id', conversationId).order('created_at').limit(500)); },
    async send(conversationId: string, body: string) { must(await db.from('messages').insert({ conversation_id: conversationId, sender_id: adminId, body: body.trim() })); },
    async markRead(conversationId: string) { must(await db.rpc('mark_conversation_read', { p_conversation: conversationId })); },

    // ---- Notificaciones
    async notify(title: string, body: string, clientId: string | null) {
      return must<number>(await db.rpc('admin_send_notification', { p_title: title, p_body: body, p_client: clientId }));
    },
    async myNotifications() {
      return must<{ id: string; title: string; body: string; created_at: string; read_at: string | null; kind: string }[]>(
        await db.from('notifications').select('*').eq('user_id', adminId).order('created_at', { ascending: false }).limit(60));
    },
    async markMyNotificationsRead() { must(await db.rpc('mark_notifications_read', { p_ids: null })); },
    async savePushToken(token: string) { must(await db.from('push_tokens').upsert({ token, user_id: adminId, app: 'admin', updated_at: new Date().toISOString() })); },

    // ---- Configuración y contenido
    async settings() { return must<BusinessSettings>(await db.from('business_settings').select('*').eq('id', 1).single()); },
    async saveSettings(patch: Partial<BusinessSettings>) {
      const { id: _i, updated_at: _u, currency: _c, ...rest } = patch;
      must(await db.from('business_settings').update(rest).eq('id', 1));
    },
    async prices() { return must<ServicePrice[]>(await db.from('service_prices').select('*').order('sort_order')); },
    async savePrice(p: Partial<ServicePrice> & { name: string; amount_crc: number }) {
      if (p.id) { const { id, created_at: _c, ...rest } = p; must(await db.from('service_prices').update(rest).eq('id', id)); }
      else must(await db.from('service_prices').insert(p));
    },
    async deletePrice(id: string) { must(await db.from('service_prices').delete().eq('id', id)); },
    async blocks() { return must<ContentBlock[]>(await db.from('content_blocks').select('*').order('sort_order')); },
    async saveBlock(b: Partial<ContentBlock> & { key: string; title: string }) {
      if (b.id) { const { id, updated_at: _u, ...rest } = b; must(await db.from('content_blocks').update(rest).eq('id', id)); }
      else must(await db.from('content_blocks').insert(b));
    },
    async deleteBlock(id: string) { must(await db.from('content_blocks').delete().eq('id', id)); },

    // ---- Eliminación de cuentas
    async deletionRequests() { return must<AccountDeletionRequest[]>(await db.from('account_deletion_requests').select('*').order('created_at', { ascending: false })); },
    async updateDeletion(id: string, status: DeletionStatus, notes: string) {
      must(await db.rpc('admin_update_deletion_request', { p_request: id, p_status: status, p_notes: notes || null }));
    },
    /** Elimina definitivamente la cuenta (Edge Function con service_role). */
    async executeDeletion(requestId: string) {
      const { error } = await db.functions.invoke('admin-delete-account', { body: { request_id: requestId } });
      if (error) {
        let msg = error.message;
        try { const ctx = (error as { context?: Response }).context; if (ctx) msg = ((await ctx.json()) as { error?: string }).error ?? msg; } catch { /* sin cuerpo */ }
        throw new Error(msg);
      }
    },

    // ---- Multimedia
    async upload(folder: 'ejercicios' | 'rutinas', uri: string, mime: string) {
      const ext = mime.split('/')[1]?.replace('quicktime', 'mov').replace('jpeg', 'jpg') ?? 'bin';
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      return uploadFromUri(db, 'exercise-media', path, uri, mime);
    },
    async removeMedia(path: string) { await db.storage.from('exercise-media').remove([path]); },
  };
}
export type AdminApi = ReturnType<typeof adminApi>;
export type { IntensityLevel, TrainingLevel };
