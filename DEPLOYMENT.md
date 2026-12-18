# DEPLOYMENT.md — Publicación, actualización y mantenimiento

> Ninguna publicación se realiza sin la autorización expresa del propietario. Google Play decide la aprobación; no se considera aprobada hasta recibir su confirmación oficial.

## Orden recomendado
1. **Supabase producción**: migraciones, plantillas de correo con `{{ .Token }}`, cuenta admin con `grant_admin`, Edge Functions, secreto y webhook de push ([README.md](README.md)).
2. **Web pública**: sube `web/` a un alojamiento estático con HTTPS (GitHub Pages, Netlify, Cloudflare Pages…). Rellena `web/config.js` (URL + clave anon) y los `[MARCADORES]` legales. Regenera la política con `python3 tools/build-web.py` tras editar `PRIVACY_POLICY.md`.
3. **Configuración del negocio** desde ADMIN → Más → Configuración: contacto y URLs de privacidad/eliminación (se muestran en la app de clientes).
4. **App ADMIN**: `eas build --profile production` (APK) e instálala en tu teléfono. Entra con tu cuenta admin y comprueba que todo funciona.
5. **App CLIENTES**: `eas build --profile preview` (APK) para pruebas propias; después `--profile production` (AAB) para Google Play.
6. **Google Play Console** ([PLAY_STORE_CHECKLIST.md](PLAY_STORE_CHECKLIST.md)): ficha, Data Safety, clasificación de contenido, acceso para revisores, prueba interna → **prueba cerrada (12 testers, 14 días)** → solicitud de producción.

## Subir el AAB
Manual (recomendado al principio): Play Console → app → *Pruebas* → *Prueba interna/cerrada* → *Crear versión* → subir el `.aab`.

Con EAS Submit (requiere una cuenta de servicio de Google Play con permisos de *release*, guardada en EAS, nunca en el repositorio):

```bash
cd apps/farrach-performance-clientes && eas submit --platform android --profile production
```

`eas.json` envía a la pista **internal** como **borrador**: nada llega a los usuarios hasta que lo publiques tú en Play Console.

## Distribución privada de ADMIN
- Instala el APK solo en tus dispositivos. No lo publiques ni lo compartas.
- Aunque alguien obtuviera el APK, no podría hacer nada sin una cuenta con rol admin (comprobado en la base de datos).
- Actualizaciones: `eas update --channel production` (cambios JS) o un nuevo APK firmado con **el mismo keystore**.
- Si en el futuro decides publicarla en Google Play, necesitará su propia ficha, política y declaración de datos.

## Actualizaciones
| Tipo de cambio | Cómo se publica |
|---|---|
| Rutinas, ejercicios, vídeos, precios, textos, horarios | Desde ADMIN, inmediato |
| Pantallas, estilos, lógica JS | `eas update` (OTA) al canal `production` |
| Nuevas dependencias nativas, permisos, SDK, icono, splash | Nueva build + subida a Play (sube `version`) |
| Esquema de base de datos | Nueva migración en `supabase/migrations/` + `npm run test:db` + `supabase db push` **antes** de publicar las apps que la usen |

## Mantenimiento
- **Mensual**: `npm outdated`, revisar avisos de seguridad (`npm audit`), revisar usuarios admin y solicitudes de eliminación pendientes.
- **Cada versión de Expo SDK** (≈ 3 al año): actualizar con `npx expo install expo@latest --fix`, ejecutar todas las pruebas y probar en dispositivo.
- **Requisitos de Google Play**: cada año Google sube el *target API* obligatorio (normalmente con fecha límite el 31 de agosto). Revisar en Play Console → *Panel de control de políticas*.
- **Copias de seguridad**: además de las del plan de Supabase, `supabase db dump -f backup-AAAA-MM-DD.sql` periódicamente, guardado cifrado fuera del repositorio. Los archivos de Storage se pueden descargar con la CLI.
- **Control de cambios**: ramas por funcionalidad, *pull requests* revisadas, cada versión registrada en [RELEASE_NOTES.md](RELEASE_NOTES.md) y etiquetada (`git tag clientes-v1.0.0`, `admin-v1.0.0`).
- **Errores**: revisar *Android vitals* en Play Console (fallos y ANR) y los registros de Supabase (*Logs*). Se puede integrar un servicio de informes de errores más adelante (debe declararse en Data Safety).

## Reversión
- OTA defectuosa: `eas update:rollback` o republicar el update anterior.
- Build defectuosa en Play: detener el despliegue escalonado y subir una versión corregida (el `versionCode` no puede bajar).
- Migración defectuosa: escribir una migración correctiva (no editar migraciones ya aplicadas en producción).
