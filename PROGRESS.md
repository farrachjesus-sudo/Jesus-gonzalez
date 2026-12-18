# PROGRESS.md — Funciones implementadas y pendientes

Última actualización: 18-12-2026 · Rama `claude/farrach-performance`

## Fases
| Fase | Estado |
|---|---|
| 1. Arquitectura (monorepo, dos apps Expo, TypeScript, navegación, identidad visual) | ✅ |
| 2. Autenticación y roles (Supabase Auth, RLS, rol admin solo por SQL) | ✅ código · ⏳ Supabase real |
| 3. App de clientes (bienvenida, inicio, rutinas, ejercicios, cronómetro, registro) | ✅ código · ⏳ dispositivo |
| 4. App admin (panel, clientes, ejercicios, constructor, asignación) | ✅ código · ⏳ dispositivo |
| 5. Inscripciones (formulario, ₡2.000, estados, pagos manuales, aprobación) | ✅ |
| 6. Seguimiento (progreso, estadísticas, gráficos, historial, fotos) | ✅ |
| 7. Reservas (calendario, 1:1, grupos ≤ 6, control de plazas en BD) | ✅ |
| 8. Comunicación (mensajería, notificaciones, avisos de nuevas rutinas, push) | ✅ código · ⏳ FCM |
| 9. Música (reproductor, 3 modos, volumen, preferencias, avisos sobre la música) | ✅ con pistas provisionales |
| 10. Publicación (EAS, AAB/APK, privacidad, Data Safety, eliminación, ficha, revisores) | 🟡 preparado · ⏳ acciones del propietario |

## Implementado
**Base de datos** — 5 migraciones, 24 tablas, 35 funciones, RLS forzada en todo, Storage privado, Realtime, biblioteca de ~37 ejercicios y rutina «Circuito FARRACH». 104 pruebas automáticas.

**Edge Functions** — `admin-create-client` (alta por invitación, sin contraseñas), `admin-delete-account` (eliminación con cascada, fotos y pagos anonimizados), `send-push` (Expo Push vía webhook protegido).

**App CLIENTES** — bienvenida, login, registro/solicitud con consentimiento, recuperación por código, estado de inscripción, inicio «Mi entrenamiento de hoy», Mis rutinas, áreas (Boxeo, Fuerza, HIIT, Preparación), detalle de rutina con intensidades permitidas, cronómetro premium (pausa automática en segundo plano, botón atrás, pantalla siempre encendida, avisos y vibración), resumen con resultados y RPE, ficha de ejercicio con vídeo, Mi evolución (gráficos semanales/mensuales, peso, mejores cargas, fotos), calendario y reservas, chat, notificaciones, música, perfil, eliminación de cuenta.

**App ADMIN** — login sin registro, panel, clientes (alta, expediente con perfil/rutinas/resultados/progreso/pagos, intensidad máxima, activar/suspender), biblioteca de ejercicios con fotos/vídeos (galería o cámara), constructor de rutinas (orden, series, repeticiones, carga, tiempos, ciclos, portada, vídeo, duplicar, archivar), asignación individual con ajustes, inscripciones y pagos, agenda (individual/grupal, repetición semanal, asistencia, cancelación), mensajes, notificaciones, configuración (cuota, cancelación, cronómetro, intensidades, contacto, URLs, tarifas, contenido visible), eliminación de cuentas.

**Web** — `web/index.html`, `privacidad.html`, `eliminar-cuenta.html`.

**Documentación** — README, CLAUDE, FARRACH_BRAND_GUIDE, DATABASE, SECURITY, ANDROID_BUILD, PLAY_STORE_CHECKLIST, PRIVACY_POLICY, DATA_SAFETY, RELEASE_NOTES, DEPLOYMENT, PROGRESS, docs/TESTING, docs/REVIEWER_ACCESS, docs/PAYMENTS_POLICY, docs/PLAY_LISTING.

## Pendiente (requiere al propietario o recursos externos)
1. Crear el proyecto Supabase, aplicar migraciones, desplegar funciones, configurar correo y webhook; crear tu cuenta admin.
2. Cuenta de Expo: `eas init` en cada app, variables EAS, credenciales FCM, primeras builds.
3. Pruebas en dispositivos Android reales ([docs/TESTING.md](docs/TESTING.md) sección 3).
4. Cuenta de Google Play Console (25 USD, verificación de identidad) y prueba cerrada 12 testers × 14 días.
5. Datos del responsable y revisión legal de la política de privacidad (`[MARCADORES]`); publicar `web/` con HTTPS.
6. Logotipo oficial, fotografías propias/licenciadas, vídeos de ejercicios y música original definitiva con derechos.
7. Capturas de pantalla reales para la ficha.

## Mejoras futuras sugeridas
- Informe de errores en producción (declararlo en Data Safety).
- Pasarela de pago local con confirmación en servidor (revisar política de Google Play antes).
- Modo sin conexión para el cronómetro con sincronización diferida.
