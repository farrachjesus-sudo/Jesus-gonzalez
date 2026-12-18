import type { ExpoConfig } from 'expo/config';

/**
 * FARRACH PERFORMANCE ADMIN — app PRIVADA del propietario.
 * Identificador Android: com.farrachperformance.admin
 * Distribución controlada (APK firmado). No tiene registro público.
 */
// ID público del proyecto EAS (no es secreto). Fijo para que las compilaciones en la nube siempre lo tengan.
const projectId = process.env.EAS_PROJECT_ID_ADMIN ?? 'e262107a-4579-4c44-9f81-fc1cd798f242';
// Valores públicos de Supabase (URL y clave anon). NUNCA la clave service_role.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

const config: ExpoConfig = {
  name: 'FARRACH ADMIN',
  slug: 'farrach-performance-admin',
  scheme: 'farrachadmin',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#080808',
  primaryColor: '#C9A66B',
  android: {
    package: 'com.farrachperformance.admin',
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#C9A66B',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
    ],
    predictiveBackGestureEnabled: false,
    allowBackup: false,
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { backgroundColor: '#080808', image: './assets/splash-icon.png', imageWidth: 220, resizeMode: 'contain' }],
    ['expo-build-properties', { android: { targetSdkVersion: 36, minSdkVersion: 24 } }],
    ['expo-image-picker', {
      cameraPermission: 'FARRACH ADMIN usa la cámara para grabar o fotografiar demostraciones de ejercicios.',
      microphonePermission: false,
      photosPermission: 'FARRACH ADMIN accede a tus fotos y vídeos solo para subir demostraciones de ejercicios.',
    }],
    ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#C9A66B', defaultChannel: 'farrach' }],
    'expo-secure-store',
  ],
  runtimeVersion: { policy: 'appVersion' },
  updates: projectId ? { url: `https://u.expo.dev/${projectId}` } : { enabled: false },
  extra: { eas: { projectId }, supabaseUrl, supabaseAnonKey },
};

export default config;
