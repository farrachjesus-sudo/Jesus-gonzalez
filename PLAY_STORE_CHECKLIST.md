# PLAY_STORE_CHECKLIST.md — Requisitos de publicación

Leyenda: ✅ hecho y verificado · 🟡 preparado en el repositorio, falta una acción tuya · ⏳ pendiente · ❌ no cumple

**Estado global: NO está lista para Google Play todavía.** Faltan las comprobaciones en dispositivo real, la prueba cerrada y los datos del propietario. No se afirmará aprobación hasta recibir la confirmación oficial de Google.

## A. Criterios del propietario (16)
| # | Criterio | Estado | Evidencia / acción |
|---|---|---|---|
| 1 | Dos apps con identificadores diferentes | ✅ | `com.farrachperformance.app` / `com.farrachperformance.admin` (prebuild). Verificar disponibilidad en Play Console |
| 2 | Ambas se compilan correctamente | 🟡 | TypeScript, bundle Hermes y prebuild ✅. Falta `eas build` real |
| 3 | Los usuarios pueden iniciar sesión | ⏳ | Código listo; probar con Supabase real |
| 4 | Los permisos funcionan | ✅/⏳ | 104 pruebas RLS ✅ en PostgreSQL local; repetir contra Supabase real |
| 5 | Clientes no acceden a la administración | ✅/⏳ | Pruebas de BD ✅; comprobar app ADMIN con cuenta cliente en dispositivo |
| 6 | Las rutinas se sincronizan | ⏳ | Realtime configurado; probar flujo ADMIN → CLIENTES en dos teléfonos |
| 7 | El cronómetro funciona | ✅/⏳ | 11 pruebas del motor ✅; probar en dispositivo (pantalla bloqueada, llamadas) |
| 8 | Los pagos se registran correctamente | ✅/⏳ | Pruebas de BD ✅; probar en app ADMIN |
| 9 | La información personal está protegida | ✅ | RLS, Storage privado, sin service_role en apps |
| 10 | Declaraciones de privacidad preparadas | 🟡 | `PRIVACY_POLICY.md`, `web/`, `DATA_SAFETY.md`: completar `[MARCADORES]` y revisión legal |
| 11 | Requisitos de pruebas cumplidos | ⏳ | Prueba cerrada 12 testers × 14 días (ver D) |
| 12 | Recursos gráficos preparados | 🟡 | Icono y gráfico provisionales; faltan logo oficial y capturas |
| 13 | Builds de producción funcionan en Android | ⏳ | Requiere AAB/APK y dispositivo |
| 14 | Sin errores críticos conocidos | ⏳ | Revisar tras las pruebas en dispositivo |

## B. Cuenta de desarrollador
- ⏳ Crear cuenta en Play Console con **tu** cuenta de Google (tarifa única de 25 USD).
- ⏳ Verificación de identidad (documento) y, si aplica, verificación de dirección/teléfono.
- ⏳ Activar la verificación en dos pasos.
- Nadie más necesita tu contraseña: para automatizar subidas se usa una cuenta de servicio con permisos limitados.

## C. Configuración técnica de la app de clientes
- ✅ `targetSdkVersion 36` (obligatorio desde 31-08-2026), `minSdkVersion 24`
- ✅ Formato AAB en el perfil `production`
- ✅ Icono adaptativo, monocromo, icono de notificación y splash propios
- ✅ Permisos mínimos; micrófono, cámara, ubicación y galería completa bloqueados
- ✅ `allowBackup=false`
- ✅ Versión gestionada por EAS (`autoIncrement`)
- 🟡 Firma: EAS + Play App Signing (al crear la primera build)
- 🟡 Credenciales FCM para push (`eas credentials`)
- ✅ Sin claves secretas en el código

## D. Pruebas en Google Play
- ⏳ Pista de **prueba interna** (hasta 100 testers) para validar la build.
- ⏳ Cuentas personales creadas después del 13-11-2023: **prueba cerrada con al menos 12 testers durante 14 días continuos** antes de pedir acceso a producción.
  - Reúne 12+ personas con cuenta de Google (clientes de confianza, familia). Usa solo datos ficticios o sus propias cuentas con su consentimiento.
  - Registra la lista de testers y las incidencias en [docs/TESTING.md](docs/TESTING.md).
- ⏳ Solicitar acceso a producción respondiendo el cuestionario sobre la prueba.

## E. Contenido de la app (Play Console)
- 🟡 Política de privacidad (URL pública HTTPS): `web/privacidad.html`
- ✅ Política también accesible dentro de la app (registro y perfil) — requiere configurar la URL
- 🟡 Eliminación de cuenta: en la app ✅ y URL web `web/eliminar-cuenta.html` 🟡 (publicar)
- 🟡 Seguridad de los datos: [DATA_SAFETY.md](DATA_SAFETY.md)
- 🟡 Acceso a la app (revisores): [docs/REVIEWER_ACCESS.md](docs/REVIEWER_ACCESS.md)
- 🟡 Clasificación de contenido, público objetivo, anuncios (No), app de salud: [docs/PLAY_LISTING.md](docs/PLAY_LISTING.md)
- ✅ Política de pagos analizada: [docs/PAYMENTS_POLICY.md](docs/PAYMENTS_POLICY.md) — sin compras en la app

## F. Ficha de la tienda
- ✅ Nombre, categoría, descripción breve (80/80) y completa
- 🟡 Correo de contacto y sitio web
- 🟡 Icono 512 y gráfico 1024×500 (provisionales)
- ⏳ 2–8 capturas reales de teléfono

## G. Recursos que deben sustituirse antes de publicar
- ⏳ Logotipo oficial de FARRACH PERFORMANCE (el monograma actual es provisional)
- ⏳ Fotografías propias o con licencia para la bienvenida y ejercicios (la imagen actual es una ilustración generada)
- ⏳ Música original definitiva con licencia/cesión de derechos (las pistas actuales son provisionales generadas por código; ver `tools/generate-audio.mjs`)
- ⏳ Vídeos de demostración de ejercicios (se suben desde ADMIN)

## H. App ADMIN (distribución privada)
- ✅ Identificador, icono y splash propios; sin registro público; acceso solo con rol admin
- ✅ Perfil `production` en APK
- ⏳ Compilar e instalar en tu teléfono; guardar el keystore
