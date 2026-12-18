# FARRACH PERFORMANCE

**STRENGTH · CONTROL · PERFORMANCE** — **TÉCNICA · FORTALEZA · SEGURIDAD**

Este repositorio contiene **dos aplicaciones Android independientes** que comparten una misma base de datos Supabase:

| | 📱 FARRACH PERFORMANCE | 👑 FARRACH PERFORMANCE ADMIN |
|---|---|---|
| Carpeta | `apps/farrach-performance-clientes` | `apps/farrach-performance-admin` |
| Para | Clientes | Solo el propietario/entrenador |
| Identificador Android | `com.farrachperformance.app` | `com.farrachperformance.admin` |
| Distribución | Google Play (AAB) | Instalación privada (APK) |
| Registro | Solicitud de inscripción (₡2.000) | Sin registro público |
| Acceso | Rol `client` | Rol `admin` (asignado solo desde SQL) |

Los identificadores son propuestas: compruébalos en Play Console antes de publicar (no se pueden cambiar después).

## Estructura

```
apps/
  farrach-performance-clientes/   App de clientes (Expo Router, propio icono, splash y navegación)
  farrach-performance-admin/      App de administración (Expo Router, propio icono, splash y navegación)
packages/shared/                  Tema, componentes UI, cronómetro, tipos, validación, cliente Supabase
supabase/
  migrations/                     Esquema, funciones, RLS, Storage y biblioteca inicial
  functions/                      Edge Functions (alta de clientes, eliminación de cuentas, push)
  tests/                          Pruebas de seguridad en PostgreSQL local (npm run test:db)
  scripts/demo_reviewer.sql       Cuenta de demostración para revisores de Google Play
web/                              Páginas públicas: privacidad y eliminación de cuenta
tools/                            Generadores de iconos, música provisional y web
```

## Requisitos

- Node.js 22 LTS y npm 10+
- Cuenta de Supabase (gratuita para empezar) y [Supabase CLI](https://supabase.com/docs/guides/cli) para las Edge Functions
- Cuenta de Expo (EAS) para compilar: `npm i -g eas-cli`
- Para las pruebas de base de datos: PostgreSQL 15+ local

## Puesta en marcha

### 1. Dependencias

```bash
npm install
```

### 2. Supabase

1. Crea un proyecto en Supabase (elige la región más cercana, p. ej. `us-east-1`).
2. Aplica las migraciones en orden (editor SQL o CLI):

   ```bash
   supabase link --project-ref TU_PROYECTO
   supabase db push
   ```

3. **Correo de recuperación de contraseña**: en *Authentication → Email Templates → Reset Password* incluye el código `{{ .Token }}` (las apps piden el código de 6 dígitos, no un enlace). Haz lo mismo en *Confirm signup* si activas la confirmación de correo.
4. **Tu cuenta de administrador** (no hay contraseñas predeterminadas):
   - *Authentication → Users → Add user*: crea tu usuario con tu correo y una contraseña que solo tú conozcas.
   - En el editor SQL: `select public.grant_admin('tu-correo@dominio.com');`
   - Esta función no se puede ejecutar desde las apps: ningún cliente puede hacerse administrador.
5. **Edge Functions**:

   ```bash
   supabase functions deploy admin-create-client
   supabase functions deploy admin-delete-account
   supabase functions deploy send-push
   supabase secrets set PUSH_WEBHOOK_SECRET=una-cadena-aleatoria-larga
   ```

6. **Notificaciones push**: *Database → Webhooks → Create*: tabla `notifications`, evento `INSERT`, tipo *Supabase Edge Function* `send-push`, cabecera `x-webhook-secret` con el mismo valor del secreto.
7. Realtime ya queda activado por la migración (publicación `supabase_realtime`).

### 3. Variables de las apps

En cada app copia `.env.example` a `.env` y completa **solo** la URL del proyecto y la clave *anon/publishable*. La clave `service_role` nunca va en las apps (el código se niega a arrancar si detecta una).

### 4. Ejecutar en desarrollo

```bash
cd apps/farrach-performance-clientes && npx expo start
```

```bash
cd apps/farrach-performance-admin && npx expo start
```

Para probar en un Android físico se recomienda una compilación `preview` (APK); ver [ANDROID_BUILD.md](ANDROID_BUILD.md).

## Comprobaciones

```bash
npm run typecheck   # TypeScript estricto en las dos apps y el paquete compartido
```

```bash
npm test            # Motor del cronómetro e intensidades
```

```bash
npm run test:db     # Migraciones + 104 pruebas de RLS y reglas de negocio en PostgreSQL local
```

Resultados registrados en [docs/TESTING.md](docs/TESTING.md).

## Documentación

- [CLAUDE.md](CLAUDE.md) — arquitectura y convenciones
- [FARRACH_BRAND_GUIDE.md](FARRACH_BRAND_GUIDE.md) — manual de identidad
- [DATABASE.md](DATABASE.md) — base de datos
- [SECURITY.md](SECURITY.md) — seguridad y permisos
- [ANDROID_BUILD.md](ANDROID_BUILD.md) — APK y AAB
- [DEPLOYMENT.md](DEPLOYMENT.md) — publicación y actualizaciones
- [PLAY_STORE_CHECKLIST.md](PLAY_STORE_CHECKLIST.md) — requisitos de Google Play
- [PRIVACY_POLICY.md](PRIVACY_POLICY.md) — borrador de política de privacidad
- [DATA_SAFETY.md](DATA_SAFETY.md) — declaración de seguridad de datos
- [RELEASE_NOTES.md](RELEASE_NOTES.md) — historial de versiones
- [PROGRESS.md](PROGRESS.md) — implementado y pendiente
- [docs/](docs/) — pruebas, acceso para revisores, política de pagos y ficha de Play Store

> Atajo: `PROJECT_REF=<ref> ./supabase/scripts/setup.sh` ejecuta el enlace, las migraciones y el despliegue de las Edge Functions, y muestra los pasos manuales restantes.
