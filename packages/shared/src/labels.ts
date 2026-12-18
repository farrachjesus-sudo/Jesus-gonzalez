import type {
  AccountStatus, AppointmentMode, AssignmentStatus, BookingStatus, DeletionStatus, IntensityLevel,
  PaymentConcept, PaymentMethod, RegistrationStatus, TrainingLevel, TrainingModality, WorkoutCategory,
} from './types';

export const registrationStatusLabel: Record<RegistrationStatus, string> = {
  solicitada: 'Solicitada',
  pendiente_pago: 'Pendiente de pago',
  pago_registrado: 'Pago registrado',
  confirmada: 'Confirmada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
};
export const accountStatusLabel: Record<AccountStatus, string> = {
  pendiente: 'Pendiente', activa: 'Activa', suspendida: 'Suspendida',
};
export const categoryLabel: Record<WorkoutCategory, string> = {
  boxeo: 'Boxeo', fuerza: 'Fuerza', hiit: 'HIIT', preparacion_fisica: 'Preparación física', funcional: 'Funcional',
};
export const levelLabel: Record<TrainingLevel, string> = {
  inicial: 'Inicial', intermedio: 'Intermedio', avanzado: 'Avanzado',
};
export const intensityLabel: Record<IntensityLevel, string> = {
  suave: 'SUAVE', fuerte: 'FUERTE', extremo: 'EXTREMO',
};
export const modalityLabel: Record<TrainingModality, string> = {
  individual: 'Individual 1:1', grupal: 'Grupo reducido (máx. 6)', mixta: 'Mixta',
};
export const appointmentModeLabel: Record<AppointmentMode, string> = {
  individual: 'Individual 1:1', grupal: 'Grupo reducido',
};
export const bookingStatusLabel: Record<BookingStatus, string> = {
  solicitada: 'Solicitada', confirmada: 'Confirmada', cancelada: 'Cancelada', asistio: 'Asistió', no_asistio: 'No asistió',
};
export const assignmentStatusLabel: Record<AssignmentStatus, string> = {
  activa: 'Activa', completada: 'Completada', archivada: 'Archivada',
};
export const paymentMethodLabel: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo', sinpe_movil: 'SINPE Móvil', transferencia: 'Transferencia', tarjeta: 'Tarjeta', otro: 'Otro',
};
export const paymentConceptLabel: Record<PaymentConcept, string> = {
  inscripcion: 'Inscripción', sesion: 'Sesión', paquete: 'Paquete', otro: 'Otro',
};
export const deletionStatusLabel: Record<DeletionStatus, string> = {
  pendiente: 'Pendiente', en_proceso: 'En proceso', completada: 'Completada', rechazada: 'Rechazada',
};
