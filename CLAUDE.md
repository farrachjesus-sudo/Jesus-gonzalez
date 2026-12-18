# CLAUDE.md — Arquitectura y convenciones de FARRACH PERFORMANCE

## Principio rector
Dos aplicaciones **independientes** (clientes y admin), no una app con dos paneles. Cada una tiene su carpeta, `app.config.ts`, icono, splash, navegación, identificador Android, versión y `eas.json`. Solo comparten `packages/shared` y la base de datos.

## Stack
- Expo SDK 58 · React Native 0.88 · React 19 · TypeScript estricto · Expo Router (`src/app`)
- Supabase: Postgres + Auth + Storage + Realtime + Edge Functions (Deno)
- npm workspaces: `apps/*`, `packages/*`. `@farrach/shared` se consume como código TS fuente.
- Las versiones de módulos nativos deben coincidir con `node_modules/expo/bundledNativeModules.json` (usar `npx expo install` cuando haya red hacia api.expo.dev).

## Seguridad (no negociable)
- La seguridad real está en la base de datos: RLS + `FORCE ROW LEVEL SECURITY` en todas las tablas, privilegios por columna y funciones `SECURITY DEFINER` con `set search_path = ''` que validan rol y estado.
- Las apps solo usan la clave **anon**. `createFarrachClient` rechaza una clave `service_role`.
- `service_role` solo vive en Edge Functions (variables del servidor).
- El rol `admin` solo se asigna con `public.grant_admin()` desde el editor SQL. Nunca crear contraseñas ni cuentas predeterminadas.
- Los pagos se registran manualmente por el admin (`recorded_by = auth.uid()`); nunca se marcan automáticamente.
- Cada cambio de esquema/permiso debe venir con pruebas en `supabase/tests/rls_tests.sql` y `npm run test:db` en verde.

## Convenciones de código
- Interfaz 100 % en español; textos de marca en mayúsculas con moderación.
- Colores y tipografía solo desde `theme.ts` (`#080808`, `#C9A66B`, `#FFFFFF`, `#171717`).
- Formato de moneda: `formatCRC()` → `₡2.000`. Fechas con zona `America/Costa_Rica`.
- Acceso a datos: `src/lib/api.ts` de cada app (nunca llamadas sueltas a Supabase en pantallas). Errores traducidos con `humanError`.
- Carga de datos con `useLoader`; sincronización con `useRealtime` (cambios de otras apps llegan sin recargar).
- Cronómetro: motor puro basado en marcas de tiempo (`packages/shared/src/timer`), probado con `node --test`. Las intensidades están acotadas por límites de seguridad y por `clients.max_intensity`.
- No usar datos simulados en producción. Los recursos provisionales (música, imágenes) están marcados como tales.

## Comandos
- `npm run typecheck` · `npm test` · `npm run test:db`
- Exportar bundle sin red: `EXPO_OFFLINE=1 npx expo export --platform android` dentro de cada app.

## Reglas operativas
- No publicar en Google Play ni ejecutar acciones irreversibles sin autorización del propietario.
- No afirmar que una prueba pasó si no se ejecutó; registrar resultados en `docs/TESTING.md`.
- No inventar datos legales ni del propietario: usar `[MARCADORES]`.
