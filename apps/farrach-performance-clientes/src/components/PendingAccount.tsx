import { Alert } from 'react-native';
import {
  Badge, Body, Button, Card, Caption, ErrorBanner, Heading, Loading, Notice, Screen, Spacer, Title, Wordmark,
  formatCRC, formatDate, registrationStatusLabel, useAuth, useLoader, type Client,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { SinpePayment } from '@/components/SinpePayment';
import { router } from 'expo-router';

const STEPS = ['solicitada', 'pendiente_pago', 'pago_registrado', 'confirmada'] as const;

/** Estado de la inscripción mientras la cuenta no está activa. */
export function PendingAccount({ client, onRefresh }: { client: Client | null; onRefresh: () => void }) {
  const api = useApi();
  const { signOut } = useAuth();
  const reg = useLoader(() => api.myRegistration(), []);
  const settings = useLoader(() => api.settings(), []);

  if (reg.loading) return <Loading />;
  const r = reg.data;
  const suspended = client?.status === 'suspendida';
  const closed = r && (r.status === 'rechazada' || r.status === 'cancelada');

  return (
    <Screen refreshing={reg.refreshing} onRefresh={() => { reg.refresh(); onRefresh(); }}>
      <Wordmark size="sm" />
      <Spacer h={28} />
      <Title>{suspended ? 'Cuenta suspendida' : 'Tu inscripción'}</Title>
      <Spacer h={12} />
      <ErrorBanner message={reg.error} onRetry={reg.refresh} />
      {suspended ? (
        <Notice tone="danger">Tu acceso está suspendido temporalmente. Contacta con tu entrenador para reactivarlo.</Notice>
      ) : r ? (
        <Card>
          <Badge label={registrationStatusLabel[r.status]} tone={closed ? 'danger' : r.status === 'pago_registrado' ? 'success' : 'gold'} />
          <Spacer h={12} />
          <Heading>{r.full_name}</Heading>
          <Caption style={{ marginTop: 4, letterSpacing: 0.5 }}>Solicitud del {formatDate(r.created_at)}</Caption>
          <Spacer h={16} />
          {STEPS.map((s, i) => {
            const reached = STEPS.indexOf(r.status as typeof STEPS[number]) >= i;
            return <Body key={s} muted={!reached} style={{ marginBottom: 4 }}>{reached ? '●' : '○'}  {registrationStatusLabel[s]}</Body>;
          })}
          <Spacer h={12} />
          <Notice>{`Inscripción: ${formatCRC(r.fee_crc)}. El pago se realiza directamente con tu entrenador; la app no cobra pagos.`}</Notice>
          {r.status === 'rechazada' && r.rejection_reason ? <Body muted>Motivo: {r.rejection_reason}</Body> : null}
        </Card>
      ) : (
        <Notice>No encontramos una solicitud de inscripción para esta cuenta. Contacta con tu entrenador.</Notice>
      )}
      {r && (r.status === 'solicitada' || r.status === 'pendiente_pago' || r.status === 'pago_registrado') ? (
        <>
          <Spacer h={16} />
          <SinpePayment
            number={settings.data?.sinpe_number ?? null}
            fee={r.fee_crc}
            declared={{ reference: r.payment_reference, at: r.payment_declared_at }}
            onDeclare={async (reference, note) => { await api.declarePayment(reference, note); reg.reload(); }}
          />
        </>
      ) : null}
      {settings.data?.contact_phone || settings.data?.whatsapp ? (
        <>
          <Spacer h={16} />
          <Caption>CONTACTO</Caption>
          <Body>{settings.data?.whatsapp ?? settings.data?.contact_phone}</Body>
        </>
      ) : null}
      <Spacer h={24} />
      {r && (r.status === 'solicitada' || r.status === 'pendiente_pago') ? (
        <Button title="CANCELAR SOLICITUD" variant="danger" onPress={() => Alert.alert('Cancelar solicitud', '¿Seguro que deseas cancelar tu solicitud de inscripción?', [
          { text: 'No' },
          { text: 'Sí, cancelar', style: 'destructive', onPress: async () => { try { await api.cancelRegistration(); reg.reload(); } catch (e) { Alert.alert('Error', (e as Error).message); } } },
        ])} />
      ) : null}
      {closed ? <Button title="ENVIAR NUEVA SOLICITUD" onPress={() => router.push('/nueva-solicitud')} /> : null}
      <Spacer h={12} />
      <Button title="ELIMINAR MI CUENTA" variant="ghost" onPress={() => router.push('/eliminar-cuenta')} />
      <Button title="CERRAR SESIÓN" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
