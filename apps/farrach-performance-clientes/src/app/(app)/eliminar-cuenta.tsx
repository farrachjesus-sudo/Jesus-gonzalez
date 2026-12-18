import { useState } from 'react';
import { Alert } from 'react-native';
import { Body, Button, ErrorBanner, Field, Notice, Screen, SectionTitle, Spacer, Title, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Requisito de Google Play: solicitar la eliminación de la cuenta y sus datos desde la app. */
export default function EliminarCuenta() {
  const api = useApi();
  const { signOut } = useSessionUser();
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => Alert.alert('Eliminar cuenta', 'Se eliminarán tu cuenta, rutinas, resultados, fotos y mensajes. ¿Deseas continuar?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Solicitar eliminación', style: 'destructive', onPress: async () => {
      setError(null);
      try { await api.requestDeletion(reason.trim()); setDone(true); } catch (e) { setError((e as Error).message); }
    } },
  ]);

  return (
    <Screen>
      <BackHeader title="Eliminar cuenta" />
      <Title>ELIMINAR MI CUENTA</Title>
      <Spacer h={12} />
      {done ? (
        <>
          <Notice tone="success">Solicitud registrada. Procesaremos la eliminación y te confirmaremos por correo electrónico.</Notice>
          <Spacer h={16} />
          <Button title="CERRAR SESIÓN" onPress={signOut} />
        </>
      ) : (
        <>
          <Body>Al confirmar, se eliminarán de forma definitiva:</Body>
          <Body muted style={{ marginTop: 8 }}>• Tu cuenta y tus datos de perfil{'\n'}• Rutinas asignadas y entrenamientos realizados{'\n'}• Medidas, resultados y fotos de progreso{'\n'}• Mensajes, reservas y notificaciones</Body>
          <Spacer h={8} />
          <Body muted>Los registros de pagos podrán conservarse durante el plazo que exija la normativa contable y fiscal aplicable; después se eliminarán.</Body>
          <SectionTitle>MOTIVO (OPCIONAL)</SectionTitle>
          <Field label="Motivo" value={reason} onChangeText={setReason} multiline maxLength={1000} />
          <ErrorBanner message={error} />
          <Button title="SOLICITAR ELIMINACIÓN" variant="danger" onPress={submit} />
        </>
      )}
    </Screen>
  );
}
