# TESTING.md — Registro de pruebas

Solo se marca como superado lo que se ha **ejecutado**. Fecha de la última ejecución: 18-12-2026.

## 1. Pruebas automáticas ejecutadas

| Suite | Comando | Resultado |
|---|---|---|
| TypeScript estricto (2 apps + shared) | `npm run typecheck` | ✅ sin errores |
| Motor del cronómetro, intensidades, formato ₡, validación | `npm test` | ✅ 11/11 |
| Migraciones + RLS + reglas de negocio (PostgreSQL 16 local con simulación de Supabase) | `npm run test:db` | ✅ 104/104 |
| Script de la cuenta de revisores | incluido en `npm run test:db` | ✅ |
| Edge Functions (tipos Deno) | `deno check supabase/functions/*/index.ts` | ✅ |
| Bundle Android (Hermes) clientes y admin | `EXPO_OFFLINE=1 npx expo export --platform android` | ✅ ≈3,7 MB cada uno |
| Proyecto nativo Android (identificador, SDK 36/24, permisos) | `npx expo prebuild --platform android` | ✅ ambas apps |
| Páginas web (carga y formulario sin configurar) | Playwright/Chromium | ✅ (envío real pendiente de Supabase) |

**Limitación**: la base de datos de prueba es PostgreSQL local con una simulación mínima de Supabase (roles, `auth.uid()`, Storage). Las políticas son las mismas, pero hay que repetir las comprobaciones clave contra el proyecto Supabase real (sección 3).

## 2. Las 22 pruebas obligatorias

| # | Prueba | Estado | Cómo se comprobó |
|---|---|---|---|
| 1 | Las dos apps son independientes | ✅ | Proyectos, identificadores, sesiones y builds separados |
| 2 | Ambas se conectan a Supabase | ⏳ | Requiere proyecto real |
| 3 | El administrador inicia sesión | ⏳ | Dispositivo + Supabase real |
| 4 | Los clientes inician sesión | ⏳ | Dispositivo + Supabase real |
| 5 | Un cliente no entra en administración | ✅ BD / ⏳ app | Pruebas BD (RPC admin rechazadas); en la app la sesión se cierra (por verificar en dispositivo) |
| 6 | El admin crea rutinas | ✅ BD / ⏳ app | Pruebas BD |
| 7 | Las rutinas se guardan | ✅ BD / ⏳ app | Pruebas BD |
| 8 | Los clientes reciben sus entrenamientos | ✅ BD / ⏳ app | Pruebas BD (visibilidad de asignaciones) |
| 9 | Los clientes no ven datos ajenos | ✅ | Pruebas BD (todas las tablas y Storage) |
| 10 | El cronómetro funciona | ✅ motor / ⏳ dispositivo | `npm test` |
| 11 | Las pausas funcionan | ✅ motor | `npm test` #3 |
| 12 | Los descansos funcionan | ✅ motor | `npm test` #1–2 |
| 13 | Los ciclos avanzan | ✅ motor | `npm test` #5 |
| 14 | Se registran los entrenamientos completados | ✅ BD / ⏳ app | Pruebas BD (`start/finish_workout_session`) |
| 15 | El progreso se guarda | ✅ BD / ⏳ app | Pruebas BD |
| 16 | La inscripción muestra ₡2.000 | ✅ | `npm test` #10 y BD #1 |
| 17 | Los pagos requieren confirmación autorizada | ✅ | Pruebas BD |
| 18 | Reservas máximo 6 | ✅ | Pruebas BD (sobrecupo rechazado) |
| 19 | Mensajes privados | ✅ | Pruebas BD |
| 20 | La música se activa y desactiva | ⏳ | Dispositivo |
| 21 | Ambas apps funcionan en Android | ⏳ | Dispositivo |
| 22 | Los permisos protegen la información | ✅ BD / ⏳ real | 104 pruebas |

## 3. Pruebas manuales pendientes (dispositivo Android real)
Registrar fecha, dispositivo, versión de Android, resultado y observaciones.

| Área | Caso | Resultado |
|---|---|---|
| Autenticación | Registro con solicitud → correo de confirmación → estado «Solicitada» | |
| Autenticación | Recuperación de contraseña con código | |
| Autenticación | Cuenta cliente en ADMIN → «Acceso denegado» | |
| Inscripción | ADMIN: pendiente de pago → registrar ₡2.000 → aprobar → el cliente pasa a activo sin reiniciar | |
| Sincronización | ADMIN crea y asigna rutina → aparece en CLIENTES en segundos | |
| Cronómetro | Trabajo/descanso/ciclos, pausa, continuar, reiniciar, finalizar, saltar | |
| Cronómetro | Bloquear pantalla / llamada entrante / cambiar de app → pausa automática y reanudación correcta | |
| Música | Activar, cambiar pista, volumen, silenciar; los avisos se oyen sobre la música | |
| Resultados | Finalizar sesión con cargas y RPE → visible en Mi evolución y en ADMIN | |
| Reservas | Reservar grupo hasta 6; el 7.º recibe «sin plazas»; cancelación dentro/fuera de plazo | |
| Mensajes | Chat en ambos sentidos, contador de no leídos, notificación push | |
| Fotos | Subir foto de progreso; el admin la ve; otro cliente no | |
| Eliminación | Desde la app y desde la web → ADMIN ejecuta → la cuenta deja de existir | |
| Pantallas | Móvil pequeño (≤ 5,5"), grande y tablet; tamaño de fuente del sistema grande | |
| Rendimiento | Arranque en frío, sin cortes en el cronómetro | |

## 4. Prueba cerrada de Google Play (12 testers × 14 días)

| Tester (alias) | Fecha de alta | Días activos | Incidencias |
|---|---|---|---|
| | | | |

Inicio: ____ · Fin (≥ 14 días continuos): ____

## 5. Registro de errores

| Fecha | App / versión | Descripción | Gravedad | Estado |
|---|---|---|---|---|
| 18-12-2026 | Clientes | Intensidad con multiplicador de descanso 0 se trataba como 1 | Media | Corregido (`Number.isFinite`) |
| 18-12-2026 | BD | Eliminar una cuenta con pagos fallaba (FK `restrict`) | Alta | Corregido: pagos conservados anonimizados (`set null`) + prueba |
| 18-12-2026 | BD | Admin no podía registrar ₡2.000 de un cliente creado directamente | Media | Corregido (política de pagos) + prueba |

## 6. Detalle de las 104 pruebas de base de datos (última ejecución)

| # | Estado | Prueba |
|---|---|---|
| 1 | OK | Registro crea perfil, rol client y solicitud "solicitada" con ₡2.000 |
| 2 | OK | Sin consentimiento no se crea solicitud |
| 3 | OK | Metadatos "role: admin" no otorgan administrador |
| 4 | OK | Administrador tiene rol admin y no rol client |
| 5 | OK | Cliente ve su propia solicitud |
| 6 | OK | Cliente pendiente no ve la biblioteca de ejercicios |
| 7 | OK | Cliente no ve perfiles ajenos |
| 8 | OK | Cliente no ve roles ajenos |
| 9 | OK | is_admin() es falso para el cliente |
| 10 | OK | Cliente no puede aprobar inscripciones |
| 11 | OK | Cliente no puede registrar pagos por RPC |
| 12 | OK | Cliente no puede insertar pagos directamente |
| 13 | OK | Cliente no puede convertirse en admin (user_roles) |
| 14 | OK | Cliente no puede ejecutar grant_admin |
| 15 | OK | Cliente no puede invocar notify_user |
| 16 | OK | Cliente no puede ver el panel de administración |
| 17 | OK | Cliente no puede cambiar el correo del perfil (columna protegida) |
| 18 | OK | Cliente puede actualizar su nombre y teléfono |
| 19 | OK | Cliente no puede autoactivarse (estado de cuenta) |
| 20 | OK | El estado del cliente sigue pendiente |
| 21 | OK | Cliente no pudo modificar la cuota de inscripción |
| 22 | OK | Admin ve todas las solicitudes |
| 23 | OK | No se puede confirmar sin pago registrado |
| 24 | OK | Admin marca pendiente de pago |
| 25 | OK | Admin registra pago de inscripción (SINPE Móvil) |
| 26 | OK | El pago registrado es de ₡2.000 |
| 27 | OK | No se puede registrar dos veces la inscripción |
| 28 | OK | Admin confirma la inscripción |
| 29 | OK | 8 clientes activos |
| 30 | OK | Admin rechaza la solicitud del atacante |
| 31 | OK | Panel del admin devuelve estadísticas |
| 32 | OK | Admin no puede insertar pagos de inscripción sin la función (evita duplicados/estado) |
| 33 | OK | Admin registra inscripción de un cliente creado directamente (sin solicitud) |
| 34 | OK | Admin registra pago de una sesión |
| 35 | OK | Una rutina individual no se puede asignar a otro cliente |
| 36 | OK | Asignar rutina genera notificación NUEVA RUTINA para c1 |
| 37 | OK | c1 ve su rutina asignada |
| 38 | OK | c1 ve los ejercicios de su rutina |
| 39 | OK | c1 activo ve la biblioteca |
| 40 | OK | c1 no ve rutinas no asignadas (Circuito FARRACH) |
| 41 | OK | c1 no puede crear rutinas |
| 42 | OK | Intensidad EXTREMO bloqueada sin autorización del entrenador |
| 43 | OK | c1 inicia entrenamiento en intensidad FUERTE |
| 44 | OK | c1 registra resultados |
| 45 | OK | c1 finaliza el entrenamiento |
| 46 | OK | No se puede cerrar dos veces la misma sesión |
| 47 | OK | c1 registra su peso corporal |
| 48 | OK | c1 no puede registrar progreso a nombre de otro |
| 49 | OK | c1 sube foto a su carpeta |
| 50 | OK | c1 no puede subir fotos a la carpeta de otro cliente |
| 51 | OK | c1 no puede subir multimedia de ejercicios |
| 52 | OK | c1 envía mensaje a su entrenador |
| 53 | OK | c1 no puede suplantar al remitente |
| 54 | OK | c1 no pudo modificar su rutina |
| 55 | OK | Sesión registrada como completada con 3 ciclos |
| 56 | OK | Mensaje del cliente notifica al admin |
| 57 | OK | c2 no ve la rutina de c1 |
| 58 | OK | c2 no ve las asignaciones de c1 |
| 59 | OK | c2 no ve sesiones ajenas |
| 60 | OK | c2 no ve resultados ajenos |
| 61 | OK | c2 no ve el progreso ajeno |
| 62 | OK | c2 no ve fotos ajenas |
| 63 | OK | c2 solo ve su conversación |
| 64 | OK | c2 no ve mensajes de c1 |
| 65 | OK | c2 solo ve sus pagos |
| 66 | OK | c2 solo ve sus notificaciones |
| 67 | OK | c2 no ve el expediente de c1 |
| 68 | OK | c2 bloqueado al escribir en conversación de c1 con id real |
| 69 | OK | No se puede crear un grupo de 7 personas |
| 70 | OK | Una sesión individual no puede tener capacidad 2 |
| 71 | OK | 6 reservas aceptadas en el grupo |
| 72 | OK | La 7.ª reserva se rechaza (grupo completo) |
| 73 | OK | Disponibilidad muestra 6/6 sin exponer a otros clientes |
| 74 | OK | c7 no ve las reservas de otros |
| 75 | OK | c7 no ve la sesión individual de c3 |
| 76 | OK | c7 no puede reservar la sesión individual de c3 |
| 77 | OK | c7 no puede insertar reservas directamente (salta la función) |
| 78 | OK | c7 reserva una sesión con plazas |
| 79 | OK | c7 no puede cancelar con menos de 12 h de antelación |
| 80 | OK | c1 cancela su reserva con antelación suficiente |
| 81 | OK | c7 ocupa la plaza liberada |
| 82 | OK | No se puede reducir la capacidad por debajo de las plazas ocupadas |
| 83 | OK | Admin confirma una reserva |
| 84 | OK | Admin registra asistencia |
| 85 | OK | Admin cancela la sesión completa |
| 86 | OK | Admin suspende a c8 |
| 87 | OK | Admin lee mensajes de c1 |
| 88 | OK | admin_send_notification llega a los clientes activos |
| 89 | OK | Confirmar reserva notifica RESERVA CONFIRMADA |
| 90 | OK | Cancelar sesión notifica a c7 |
| 91 | OK | Cliente suspendido no ve ejercicios |
| 92 | OK | Cliente suspendido no puede reservar |
| 93 | OK | Anónimo lee la cuota de inscripción ₡2.000 |
| 94 | OK | Anónimo no lee perfiles |
| 95 | OK | Anónimo no lee pagos |
| 96 | OK | Anónimo no ejecuta funciones de administración |
| 97 | OK | Anónimo puede solicitar eliminación desde la web |
| 98 | OK | Correo inválido rechazado |
| 99 | OK | Cliente solicita eliminar su cuenta desde la app |
| 100 | OK | Cliente ve solo su solicitud de eliminación |
| 101 | OK | Admin ve las solicitudes de eliminación |
| 102 | OK | Precondición: c1 tiene pagos registrados |
| 103 | OK | Eliminar la cuenta borra perfil, expediente, sesiones y mensajes |
| 104 | OK | Los pagos se conservan anonimizados tras la eliminación |
