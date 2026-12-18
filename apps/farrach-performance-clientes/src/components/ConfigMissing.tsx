import { Body, Caption, Screen, Spacer, Title, Wordmark } from '@farrach/shared';

/** Se muestra si la compilación no incluye la URL/clave pública de Supabase. */
export function ConfigMissing() {
  return (
    <Screen>
      <Spacer h={40} />
      <Wordmark />
      <Spacer h={32} />
      <Title>Configuración pendiente</Title>
      <Spacer h={12} />
      <Body muted>
        Esta compilación no tiene configurada la conexión con el servidor. Define EXPO_PUBLIC_SUPABASE_URL y
        EXPO_PUBLIC_SUPABASE_ANON_KEY (ver README.md) y vuelve a compilar.
      </Body>
      <Spacer h={12} />
      <Caption>FARRACH PERFORMANCE</Caption>
    </Screen>
  );
}
