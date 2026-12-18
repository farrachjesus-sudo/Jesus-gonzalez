import { Alert, View } from 'react-native';
import {
  Badge, Body, Button, Caption, Card, Empty, ErrorBanner, Heading, Row, Screen, SectionTitle, Spacer, Title,
  appointmentModeLabel, bookingStatusLabel, categoryLabel, formatDateTime, formatTime, spacing, useLoader,
  useRealtime, useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';

export default function Calendario() {
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const { settings } = useClient();
  const data = useLoader(async () => {
    const from = new Date();
    const to = new Date(Date.now() + 21 * 86400_000);
    const [slots, mine] = await Promise.all([api.availability(from, to), api.myBookings()]);
    return { slots, mine };
  }, []);
  useRealtime(db, 'calendario', [{ table: 'training_appointments' }, { table: 'appointment_bookings', filter: `client_id=eq.${userId}` }], data.reload);

  const upcoming = (data.data?.mine ?? []).filter((b) => new Date(b.appointment.starts_at) > new Date() && b.status !== 'cancelada')
    .sort((a, b) => a.appointment.starts_at.localeCompare(b.appointment.starts_at));

  const book = (id: string, title: string) => Alert.alert('Reservar sesión', `¿Solicitar plaza en "${title}"?`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Reservar', onPress: async () => { try { await api.book(id); data.reload(); } catch (e) { Alert.alert('No se pudo reservar', (e as Error).message); } } },
  ]);
  const cancel = (id: string) => Alert.alert('Cancelar reserva', `Puedes cancelar hasta ${settings?.booking_cancel_hours ?? 12} h antes del inicio.`, [
    { text: 'Volver', style: 'cancel' },
    { text: 'Cancelar reserva', style: 'destructive', onPress: async () => { try { await api.cancelBooking(id); data.reload(); } catch (e) { Alert.alert('No se pudo cancelar', (e as Error).message); } } },
  ]);

  // Agrupar disponibilidad por día
  const days = new Map<string, NonNullable<typeof data.data>['slots']>();
  for (const s of data.data?.slots ?? []) {
    const k = formatDateTime(s.starts_at).split(',')[0] + ' ' + new Date(s.starts_at).toISOString().slice(0, 10);
    days.set(k, [...(days.get(k) ?? []), s]);
  }

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <Title>CALENDARIO</Title>
      <Body muted style={{ marginTop: 4 }}>Entrenamiento individual 1:1 y grupos reducidos de hasta {settings?.max_group_size ?? 6} personas.</Body>
      <ErrorBanner message={data.error} onRetry={data.refresh} />

      <SectionTitle>MIS SESIONES</SectionTitle>
      {upcoming.length === 0 ? <Body muted>No tienes sesiones próximas.</Body> : upcoming.map((b) => (
        <Card key={b.id} style={{ marginBottom: spacing.sm }} active={b.status === 'confirmada'}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Heading>{b.appointment.title}</Heading>
              <Body muted>{formatDateTime(b.appointment.starts_at)} – {formatTime(b.appointment.ends_at)}</Body>
              {b.appointment.location ? <Caption style={{ marginTop: 2, letterSpacing: 0.3 }}>{b.appointment.location}</Caption> : null}
            </View>
            <Badge label={bookingStatusLabel[b.status]} tone={b.status === 'confirmada' ? 'success' : 'warning'} />
          </Row>
          {b.status === 'solicitada' || b.status === 'confirmada' ? (
            <><Spacer h={10} /><Button small variant="ghost" title="CANCELAR RESERVA" onPress={() => cancel(b.id)} /></>
          ) : null}
        </Card>
      ))}

      <SectionTitle>HORARIOS DISPONIBLES</SectionTitle>
      {[...days.entries()].map(([day, slots]) => (
        <View key={day}>
          <Caption style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>{day.split(' ')[0].toUpperCase()}</Caption>
          {slots.map((s) => {
            const left = s.capacity - s.taken;
            const mine = s.my_booking_id && s.my_booking_status !== 'cancelada';
            return (
              <Card key={s.id} style={{ marginBottom: spacing.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Heading>{formatTime(s.starts_at)} · {s.title}</Heading>
                    <Body muted style={{ fontSize: 13 }}>
                      {appointmentModeLabel[s.mode]}{s.category ? ' · ' + categoryLabel[s.category] : ''} · {left > 0 ? `${left} de ${s.capacity} plazas libres` : 'Completo'}
                    </Body>
                  </View>
                  {mine ? <Badge label="Reservado" tone="success" />
                    : <Button small title={left > 0 ? 'RESERVAR' : 'COMPLETO'} disabled={left <= 0} onPress={() => book(s.id, s.title)} />}
                </Row>
              </Card>
            );
          })}
        </View>
      ))}
      {data.data && data.data.slots.length === 0 ? <Empty title="Sin horarios publicados" message="Tu entrenador publicará nuevas sesiones próximamente." /> : null}
    </Screen>
  );
}
