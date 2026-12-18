import type { ExpoConfig } from 'expo/config';

/**
 * FARRACH PERFORMANCE — app de CLIENTES (Google Play).
 * Identificador Android: com.farrachperformance.app
 * Las variables EXPO_PUBLIC_* son públicas (van dentro del APK): solo URL y clave anon.
 */
// ID público del proyecto EAS (no es secreto). Fijo para que las compilaciones en la nube siempre lo tengan.
const projectId = process.env.EAS_PROJECT_ID_CLIENTES ?? '5700e0fa-314c-4336-900a-814c2b0d7d95';
// Valores públicos de Supabase (URL y clave anon). NUNCA la clave service_role.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const version = '1.0.0';

const config: ExpoConfig = {
  name: 'FARRACH PERFORMANCE',
  slug: 'farrach-performance',
  scheme: 'farrachperformance',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#080808',
  primaryColor: '#C9A66B',
  description: 'Entrena con propósito. Boxeo técnico, fuerza y preparación física personalizada.',
  android: {
    package: 'com.farrachperformance.app',
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#080808',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Permisos mínimos: no se usan cámara, micrófono, ubicación ni contactos
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.CAMERA',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_MEDIA_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
    ],
    predictiveBackGestureEnabled: false,
    allowBackup: false,
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', {
      backgroundColor: '#080808',
      image: './assets/splash-icon.png',
      imageWidth: 220,
      resizeMode: 'contain',
    }],
    ['expo-build-properties', {
      android: {
        // Google Play: desde el 31-08-2026 las apps nuevas y actualizaciones deben apuntar a API 36+
        targetSdkVersion: 36,
        minSdkVersion: 24,
      },
    }],
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    ['expo-image-picker', { cameraPermission: false, microphonePermission: false, photosPermission: 'FARRACH PERFORMANCE usa tus fotos solo si eliges subir una foto de progreso.' }],
    ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#C9A66B', defaultChannel: 'farrach' }],
    'expo-secure-store',
    'expo-web-browser',
  ],
  experiments: { typedRoutes: false },
  runtimeVersion: { policy: 'appVersion' },
  updates: projectId ? { url: `https://u.expo.dev/${projectId}` } : { enabled: false },
  extra: {
    eas: { projectId },
    supabaseUrl,
    supabaseAnonKey,
    privacyPolicyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL ?? null,
    accountDeletionUrl: process.env.EXPO_PUBLIC_DELETION_URL ?? null,
  },
};

export default config;
