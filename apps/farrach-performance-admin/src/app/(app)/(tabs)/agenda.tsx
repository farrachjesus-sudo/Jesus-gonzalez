import { useState } from 'react';
import { router } from 'expo-router';
import { Badge, Button, Chips, Empty, ErrorBanner, ListItem, Row, Screen, Spacer, Title, appointmentModeLabel, formatDateTime, formatTime, useLoader, useRealtime, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';

export default function Agenda() {
  const api = useApi();
  const { client: db } = useSessionUser();
  const [range, setRange] = useState<'7' | '30' | 'pasadas'>('7');
  const list = useLoader(() => {
    const now = new Date();
    if (range === 'pasadas') return api.appointments(new Date(now.getTime() - 30 * 86400_000), now);
    return api.appointments(new Date(now.getTime() - 3 * 3600_000), new Date(now.getTime() + Number(range) * 86400_000));
  }, [range]);
  useRealtime(db, 'agenda', [{ table: 'training_appointments' }, { table: 'appointment_bookings' }], list.reload);
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>RESERVAS</Title>
        <Button small title="+ SESIÓN" onPress={() => router.push('/sesion-nueva')} />
      </Row>
      <Spacer h={12} />
      <Chips value={range} onChange={setRange} options={[{ value: '7', label: '7 días' }, { value: '30', label: '30 días' }, { value: 'pasadas', label: 'Pasadas' }]} />
      <Spacer h={12} />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {(list.data ?? []).map((a) => {
        const taken = a.bookings.filter((b) => ['solicitada', 'confirmada', 'asistio'].includes(b.status)).length;
        const pending = a.bookings.filter((b) => b.status === 'solicitada').length;
        return (
          <ListItem key={a.id} title={`${formatDateTime(a.starts_at)}–${formatTime(a.ends_at)}`}
            subtitle={`${a.title} · ${appointmentModeLabel[a.mode]} · ${taken}/${a.capacity} plazas${pending ? ` · ${pending} por confirmar` : ''}`}
            right={a.status !== 'programada' ? <Badge label={a.status === 'cancelada' ? 'Cancelada' : 'Completada'} tone={a.status === 'cancelada' ? 'danger' : 'muted'} /> : pending ? <Badge label="Pendiente" tone="warning" /> : undefined}
            onPress={() => router.push({ pathname: '/sesion/[id]', params: { id: a.id } })} />
        );
      })}
      {!list.loading && (list.data ?? []).length === 0 ? <Empty title="Sin sesiones" message="Crea sesiones individuales 1:1 o grupos de hasta 6 personas." /> : null}
    </Screen>
  );
}
