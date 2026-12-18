# DATABASE.md — Base de datos de FARRACH PERFORMANCE

PostgreSQL en Supabase. Migraciones en `supabase/migrations/` (aplicar en orden):

| Archivo | Contenido |
|---|---|
| `…0001_schema.sql` | Tipos enumerados, tablas, claves, restricciones, índices, triggers `updated_at` |
| `…0002_functions.sql` | Lógica de negocio (RPC) y triggers |
| `…0003_rls.sql` | Privilegios, RLS, políticas y publicación Realtime |
| `…0004_storage.sql` | Buckets privados y políticas de Storage |
| `…0005_seed_library.sql` | Categorías, ~37 ejercicios, rutina «Circuito FARRACH», contenido y tarifa de inscripción |

## Tablas

| Tabla | Propósito |
|---|---|
| `profiles` | Perfil 1:1 con `auth.users` (nombre, correo, teléfono, avatar) |
| `user_roles` | Roles `client` / `admin` (el admin solo se concede con `grant_admin`) |
| `clients` | Expediente deportivo: estado (pendiente/activa/suspendida), edad, objetivo, experiencia, modalidad, nivel, **intensidad máxima autorizada**, notas médicas y del entrenador |
| `registration_requests` | Solicitudes de inscripción (estados: solicitada, pendiente de pago, pago registrado, confirmada, rechazada, cancelada); consentimiento obligatorio; una solicitud abierta por persona |
| `payments` | Pagos registrados manualmente (₡, método, referencia, quién lo registró, anulación). Un único pago de inscripción vigente por solicitud. Al eliminar una cuenta se conservan anonimizados (`client_id` → NULL) |
| `business_settings` | Fila única: cuota de inscripción (₡2.000), moneda CRC, máx. grupo (≤ 6), horas de cancelación, cronómetro por defecto, multiplicadores de intensidad, contacto, URLs legales |
| `service_prices` | Tarifas de servicios presenciales |
| `content_blocks` | Contenido visible para clientes, editable sin publicar versión |
| `exercise_categories`, `exercises` | Biblioteca con instrucciones, errores habituales, imagen, vídeo, valores por defecto |
| `workout_templates`, `workout_template_exercises` | Rutinas (categoría, nivel, trabajo/descanso/ciclos/preparación, saltos permitidos, rutina individual opcional) y sus ejercicios ordenados con series, repeticiones, carga, tiempo y descanso |
| `workout_assignments` | Asignación a un cliente con ajustes individuales y notas del coach |
| `workout_sessions`, `exercise_results` | Entrenamientos realizados (intensidad, duración, ciclos, RPE) y resultados por ejercicio |
| `progress_records`, `progress_photos` | Peso, medidas, pruebas físicas y fotografías privadas |
| `training_appointments`, `appointment_bookings` | Sesiones 1:1 (capacidad 1) y grupales (2–6) y sus reservas/asistencia |
| `conversations`, `messages` | Una conversación privada por cliente con el entrenador |
| `notifications`, `push_tokens` | Notificaciones en la app y tokens de push |
| `account_deletion_requests` | Solicitudes de eliminación (app o web) |

## Reglas garantizadas por la base de datos
- **Capacidad**: el trigger `enforce_booking_capacity` bloquea la fila de la sesión (`FOR UPDATE`) y rechaza reservas que superen la capacidad; las sesiones grupales tienen como máximo 6 plazas (`check`), y no se puede reducir la capacidad por debajo de las reservas existentes.
- **Inscripción**: no se puede aprobar sin un pago registrado vigente; los pagos solo los crea un admin y quedan firmados con su id.
- **Intensidad**: `start_workout_session` rechaza intensidades superiores a la autorizada al cliente.
- **Estado**: solo clientes `activa` ven rutinas, ejercicios y pueden reservar o entrenar.
- **Cancelación**: el cliente solo cancela con la antelación configurada (`booking_cancel_hours`).

## Funciones RPC principales
Cliente: `start_workout_session`, `finish_workout_session`, `book_appointment`, `cancel_my_booking`, `appointment_availability` (no expone a otros clientes), `cancel_my_registration`, `resubmit_registration`, `mark_conversation_read`, `mark_notifications_read`, `request_my_account_deletion`.

Admin (todas comprueban `require_admin()`): `admin_mark_registration_pending_payment`, `admin_register_registration_payment`, `admin_approve_registration`, `admin_reject_registration`, `admin_set_client_status`, `admin_void_payment`, `admin_set_booking_status`, `admin_add_booking`, `admin_cancel_appointment`, `admin_send_notification`, `admin_update_deletion_request`, `admin_dashboard_stats`.

Anónimo: `request_account_deletion_public` (página web de eliminación; valida correo y limita duplicados a 1/día).

Solo SQL/servidor: `grant_admin(email)`.

## Storage
- `exercise-media` (privado, 100 MB, imágenes y vídeo MP4/MOV): lectura admin y clientes activos; escritura solo admin.
- `progress-photos` (privado, 10 MB, imágenes): cada cliente solo en su carpeta `<user_id>/`; el admin puede ver y borrar.
- Las apps muestran archivos mediante URLs firmadas temporales.

## Sincronización (Realtime)
Publicadas: `workout_assignments`, `workout_templates`, `workout_template_exercises`, `messages`, `notifications`, `appointment_bookings`, `training_appointments`, `registration_requests`, `workout_sessions`, `clients`. Realtime respeta RLS: cada usuario solo recibe los cambios que puede leer.

## Copias de seguridad
Las copias automáticas y su retención dependen del plan de Supabase (consúltalo en el panel). Independientemente del plan, exporta periódicamente con `supabase db dump`. Ver [DEPLOYMENT.md](DEPLOYMENT.md).
