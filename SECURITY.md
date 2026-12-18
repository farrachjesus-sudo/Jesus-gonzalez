# SECURITY.md — Seguridad y permisos

## Modelo de amenazas
Se asume que cualquier persona puede descompilar el APK de clientes y llamar directamente a la API de Supabase con la clave anon. Por eso **ninguna** regla de seguridad depende de la app: todas se aplican en PostgreSQL.

## Separación de las dos apps
| Capa | Clientes | Admin |
|---|---|---|
| App | `AuthProvider requiredRole="client"`: cierra la sesión de cuentas sin rol cliente | `requiredRole="admin"`: cierra la sesión y muestra «Acceso denegado» a cualquier cuenta sin rol admin |
| Registro | Solicitud de inscripción | No existe pantalla de registro |
| Base de datos | Solo sus filas (RLS) | `is_admin()` en políticas y `require_admin()` en RPC |
| Sesión guardada | `farrach-clientes-auth` | `farrach-admin-auth` (independientes) |

## Roles
- Todo usuario nuevo recibe **solo** el rol `client` (trigger `handle_new_user`); los metadatos del registro no pueden pedir otro rol.
- `user_roles` no tiene privilegios de escritura para `anon`/`authenticated`.
- `grant_admin(email)` está revocada para la API: solo se ejecuta desde el editor SQL del propietario.

## Base de datos
- `ENABLE` + `FORCE ROW LEVEL SECURITY` en todas las tablas públicas.
- Privilegios revocados por defecto y concedidos tabla a tabla; `profiles` solo permite actualizar `full_name`, `phone`, `avatar_path`.
- Funciones `SECURITY DEFINER` con `search_path` vacío; `EXECUTE` revocado a `public`/`anon` salvo lo explícitamente público.
- Restricciones `check` en longitudes, rangos e importes; estados con enumerados.
- Pruebas automáticas: `npm run test:db` ejecuta 104 comprobaciones (aislamiento entre clientes, intentos de escalada a admin, pagos falsos, sobrecupo, intensidades no autorizadas, mensajes ajenos, Storage, eliminación de cuentas…). Ver [docs/TESTING.md](docs/TESTING.md).

## Credenciales
- Las apps contienen únicamente `EXPO_PUBLIC_SUPABASE_URL` y la clave anon (públicas por diseño). `createFarrachClient` aborta si la clave es `service_role`.
- `service_role` solo existe como variable del servidor de las Edge Functions.
- `.env`, keystores (`*.jks`, `*.keystore`), `credentials.json` y cuentas de servicio están en `.gitignore`.
- La firma de Android la gestiona EAS (credenciales remotas) o Play App Signing. Nunca subir el keystore al repositorio.
- No existen contraseñas por defecto. La cuenta de revisores se crea a mano y su contraseña solo se escribe en Play Console.

## Archivos y multimedia
- Buckets privados; acceso por URL firmada de corta duración.
- Fotos de progreso: carpeta por usuario aplicada por política de Storage; tipos MIME y tamaño limitados.

## Datos sensibles
- Medidas corporales, notas médicas y fotos son datos sensibles: solo los ven el cliente y el administrador.
- La app de clientes desactiva `allowBackup` y bloquea permisos innecesarios (micrófono, cámara, ubicación, contactos).
- Contraseñas: mínimo 8 caracteres con letras y números; recuperación por código enviado al correo.

## Eliminación de cuentas
- Solicitud desde la app (sesión verificada) o desde la web pública (requiere verificación de identidad por el admin).
- La Edge Function `admin-delete-account` (solo admin) elimina el usuario de Auth (cascada), sus fotos y conserva pagos anonimizados. No permite eliminar cuentas admin.

## Edge Functions
- `admin-create-client` y `admin-delete-account`: verifican el JWT y el rol admin en `user_roles` antes de usar `service_role`.
- `send-push`: sin JWT (Database Webhook) protegida con `x-webhook-secret`.

## Recomendaciones para el propietario
- Activa la verificación en dos pasos en tus cuentas de Google, Expo y Supabase.
- Usa una contraseña única y larga para tu cuenta admin.
- Revisa periódicamente *Authentication → Users* y `select * from public.user_roles where role = 'admin'`.
- Instala la app ADMIN solo en tu teléfono; no compartas el APK.

## Reportar una vulnerabilidad
Escribe a [CORREO DE CONTACTO DE SEGURIDAD]. No publiques la vulnerabilidad hasta que se corrija.
