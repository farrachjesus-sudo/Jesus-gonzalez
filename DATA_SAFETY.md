# DATA_SAFETY.md — Declaración de seguridad de datos (Google Play)

Borrador para el formulario *Play Console → Contenido de la app → Seguridad de los datos* de **FARRACH PERFORMANCE** (`com.farrachperformance.app`). Basado en el código real del repositorio (dic. 2026). Revísalo de nuevo si se añaden SDK (analítica, informes de errores, pagos…).

## Respuestas generales
| Pregunta | Respuesta |
|---|---|
| ¿La app recopila o comparte datos de usuario de los tipos requeridos? | **Sí** |
| ¿Todos los datos se cifran en tránsito? | **Sí** (HTTPS/TLS hacia Supabase y Expo) |
| ¿Ofreces una forma de solicitar la eliminación de datos? | **Sí** — en la app (*Mi perfil → Eliminar mi cuenta*) y en la web `[URL]/eliminar-cuenta.html` |
| ¿Se comparten datos con terceros? | **No**. Supabase, Expo y Google (FCM) actúan como proveedores de servicios que tratan los datos por cuenta del desarrollador, lo cual Google no considera «compartir». |
| Publicidad / rastreo | No hay SDK de publicidad ni de analítica |

## Datos recopilados
| Categoría Play | Tipo | Dato concreto en la app | ¿Obligatorio? | Finalidad | ¿Efímero? |
|---|---|---|---|---|---|
| Información personal | Nombre | Nombre completo | Obligatorio | Funcionalidad, gestión de la cuenta | No |
| Información personal | Dirección de correo | Correo de la cuenta | Obligatorio | Gestión de la cuenta, comunicaciones del desarrollador | No |
| Información personal | Número de teléfono | Teléfono | Obligatorio | Funcionalidad, comunicaciones | No |
| Información personal | Otra información | Edad, objetivo, experiencia, modalidad | Obligatorio (edad, objetivo) | Funcionalidad | No |
| Salud y actividad física | Información de salud | Peso, % grasa, medidas, observaciones médicas/lesiones | Opcional | Funcionalidad (personalizar el entrenamiento) | No |
| Salud y actividad física | Información de actividad física | Entrenamientos, duración, cargas, series, repeticiones, esfuerzo, pruebas físicas, asistencia | Obligatorio al usar la app | Funcionalidad | No |
| Fotos y vídeos | Fotos | Fotos de progreso subidas por el usuario | Opcional | Funcionalidad | No |
| Mensajes | Otros mensajes en la app | Chat con el entrenador | Opcional | Funcionalidad | No |
| Información financiera | Historial de compras | Registro manual de pagos de servicios presenciales (importe, fecha, método, referencia). Sin datos de tarjeta | Lo registra el entrenador | Funcionalidad, gestión de la cuenta | No |
| Actividad en la app | Otro contenido generado por el usuario | Notas de entrenamiento, motivo de solicitudes | Opcional | Funcionalidad | No |
| ID de dispositivo u otros | ID de dispositivo u otros | Token de notificaciones push (Expo/FCM) | Opcional (si acepta notificaciones) | Funcionalidad (notificaciones) | No |

**No se recopila**: ubicación, contactos, calendario, audio, archivos, historial web, identificadores publicitarios, datos de tarjeta, lista de apps instaladas.

## Prácticas de seguridad
- Cifrado en tránsito (TLS) y en reposo (infraestructura de Supabase).
- Control de acceso por fila en la base de datos: cada cliente solo accede a sus datos; el administrador accede a los de sus clientes.
- Archivos privados con URLs firmadas temporales.
- Contraseñas gestionadas por Supabase Auth (con hash).
- Copia de seguridad de Android desactivada (`allowBackup=false`) para no exportar la sesión.

## SDK incluidos y datos que tratan
| SDK | Función | Datos |
|---|---|---|
| `@supabase/supabase-js` | Base de datos, autenticación, archivos, tiempo real | Todos los datos anteriores (alojados en el proyecto Supabase del desarrollador) |
| `expo-notifications` | Notificaciones push | Token del dispositivo, texto de la notificación |
| `expo-updates` | Actualizaciones OTA | Versión de la app y del runtime, plataforma (técnico, no personal) |
| `expo-image-picker` | Elegir fotos de progreso | Solo la foto elegida por el usuario (selector del sistema, sin permiso de galería completo) |
| `expo-audio`, `expo-video`, `expo-image`, `expo-haptics`, `expo-keep-awake` | Reproducción local | Ninguno |

## App ADMIN
No se publica en Google Play, por lo que no requiere este formulario. Si algún día se publica, necesitará su propia declaración (incluye cámara para grabar demostraciones).
