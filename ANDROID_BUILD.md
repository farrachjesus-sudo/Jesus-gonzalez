# ANDROID_BUILD.md — Compilar APK y AAB

Cada app se compila **por separado** desde su carpeta con EAS Build. Perfiles (`eas.json` de cada app):

| Perfil | Clientes | Admin | Uso |
|---|---|---|---|
| `development` | APK | APK | Pruebas rápidas internas |
| `preview` | APK | APK | Instalación directa en teléfonos de prueba |
| `production` | **AAB** | **APK** | Clientes → Google Play · Admin → instalación privada |

Configuración Android verificada con `expo prebuild` (dic. 2026):

| | Clientes | Admin |
|---|---|---|
| applicationId | `com.farrachperformance.app` | `com.farrachperformance.admin` |
| targetSdkVersion | 36 (Android 16) | 36 |
| minSdkVersion | 24 (Android 7.0) | 24 |
| Permisos | INTERNET, VIBRATE, MODIFY_AUDIO_SETTINGS (+ notificaciones) | INTERNET, VIBRATE (+ cámara al grabar demostraciones) |

Google Play exige targetSdk 36 para apps nuevas y actualizaciones desde el 31-08-2026. `expo-build-properties` lo fija en `app.config.ts`.

## 1. Preparación (una sola vez)

```bash
npm i -g eas-cli
```

```bash
eas login
```

En **cada** carpeta de app:

```bash
cd apps/farrach-performance-clientes
```

```bash
eas init
```

`eas init` crea el proyecto en Expo y muestra su ID. Como la configuración es dinámica (`app.config.ts`), guarda ese ID en la variable `EAS_PROJECT_ID_CLIENTES` (o `EAS_PROJECT_ID_ADMIN` para la app admin), tanto en tu `.env` local como en las variables de EAS:

```bash
eas env:create --name EAS_PROJECT_ID_CLIENTES --value TU_ID --environment production --environment preview --environment development --visibility plaintext
```

Crea también las variables públicas de Supabase y las URLs legales (visibilidad `plaintext`, son públicas):

```bash
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://TU-PROYECTO.supabase.co --environment production --environment preview --environment development --visibility plaintext
```

```bash
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value TU_CLAVE_ANON --environment production --environment preview --environment development --visibility plaintext
```

```bash
eas env:create --name EXPO_PUBLIC_PRIVACY_URL --value https://TU-DOMINIO/privacidad.html --environment production --environment preview --visibility plaintext
```

```bash
eas env:create --name EXPO_PUBLIC_DELETION_URL --value https://TU-DOMINIO/eliminar-cuenta.html --environment production --environment preview --visibility plaintext
```

Repite en `apps/farrach-performance-admin` con `EAS_PROJECT_ID_ADMIN` (las URLs legales no son necesarias). **Nunca** crees una variable con la clave `service_role`.

## 2. Notificaciones push (FCM)
Las notificaciones en Android requieren credenciales de Firebase Cloud Messaging V1:
1. Crea un proyecto en Firebase y registra las dos apps Android con sus identificadores.
2. Genera una clave de cuenta de servicio (JSON) de FCM V1.
3. `eas credentials` → Android → *Google Service Account* → *FCM V1* y súbela. No la guardes en el repositorio.

## 3. Firma
- La primera compilación pide generar un keystore: acepta que **EAS lo gestione** (queda cifrado en tu cuenta de Expo).
- En Google Play activa **Play App Signing** (obligatorio para AAB): Google guarda la clave de firma final y el keystore de EAS actúa como clave de subida.
- Descarga una copia de seguridad del keystore con `eas credentials` y guárdala fuera del repositorio (gestor de contraseñas).
- La app admin usa su propio keystore. Guárdalo también: sin él no podrás actualizar el APK instalado.

## 4. Compilar

APK de prueba (clientes):

```bash
cd apps/farrach-performance-clientes && eas build --platform android --profile preview
```

AAB para Google Play (clientes):

```bash
cd apps/farrach-performance-clientes && eas build --platform android --profile production
```

APK privado (admin):

```bash
cd apps/farrach-performance-admin && eas build --platform android --profile production
```

EAS devuelve un enlace para descargar el archivo. Instala el APK en el teléfono (permitiendo *instalar apps desconocidas* para el navegador o el gestor de archivos).

## 5. Versiones
- `appVersionSource: remote`: EAS lleva el `versionCode` y lo incrementa en cada build de producción (`autoIncrement`).
- La versión visible (`version` en `app.config.ts`, p. ej. `1.0.0`) se sube a mano cuando cambie el código nativo o funcionalidades importantes. Registra cada versión en [RELEASE_NOTES.md](RELEASE_NOTES.md).
- `runtimeVersion` sigue la versión de la app: las actualizaciones OTA solo llegan a binarios con la misma versión.

## 6. Actualizaciones sin publicar (OTA)
Para cambios solo de JavaScript/diseño (sin módulos nativos nuevos):

```bash
cd apps/farrach-performance-clientes && eas update --channel production --message "Descripción del cambio"
```

Los cambios de **contenido** (rutinas, ejercicios, precios, textos, vídeos) no necesitan ni build ni update: se hacen desde FARRACH PERFORMANCE ADMIN y se reflejan en tiempo real.

## 7. Compilación local (opcional)
Requiere Android Studio y JDK 17: `npx expo prebuild --platform android` y luego `cd android && ./gradlew bundleRelease`. La carpeta `android/` está en `.gitignore` (se regenera).

## Estado de verificación
- ✅ `expo prebuild` genera ambos proyectos Android con los identificadores, SDK y permisos de la tabla.
- ✅ `expo export --platform android` genera el bundle Hermes de ambas apps (≈3,7 MB cada uno).
- ⏳ Compilación EAS real y prueba en dispositivo físico: **pendiente** (requiere tu cuenta de Expo). Ver [docs/TESTING.md](docs/TESTING.md).
