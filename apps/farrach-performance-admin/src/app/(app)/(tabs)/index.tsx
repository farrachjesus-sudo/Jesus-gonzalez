import { View } from 'react-native';
import { router } from 'expo-router';
import {
  Badge, Body, ErrorBanner, ListItem, Row, Screen, SectionTitle, Spacer, StatTile, Title, Wordmark, formatCRC,
  formatDateTime, spacing, useLoader, useRealtime, useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';

export default function Dashboard() {
  const api = useApi();
  const { client: db, profile } = useSessionUser();
  const data = useLoader(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86400_000);
    const [stats, today, sessions] = await Promise.all([api.stats(), api.appointments(start, end), api.recentSessions()]);
    return { stats, today, sessions };
  }, []);
  useRealtime(db, 'dash', [
    { table: 'registration_requests' }, { table: 'appointment_bookings' }, { table: 'workout_sessions' }, { table: 'messages' },
  ], data.reload);
  const s = data.data?.stats;
  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Wordmark size="sm" />
        <Badge label="ADMIN" />
      </Row>
      <Spacer h={20} />
      <Title>Hola{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</Title>
      <Body muted>Control total de FARRACH PERFORMANCE.</Body>
      <ErrorBanner message={data.error} onRetry={data.refresh} />
      <Spacer h={16} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <StatTile label="Clientes" value={s?.total_clients ?? '—'} hint={`${s?.active_clients ?? 0} activos`} onPress={() => router.push('/clientes')} />
        <StatTile label="Solicitudes" value={s?.open_requests ?? '—'} hint={`${s?.pending_payments ?? 0} pendientes de pago`} highlight={!!s?.open_requests} onPress={() => router.push('/inscripciones')} />
        <StatTile label="Pagos del mes" value={s ? formatCRC(s.payments_month_crc) : '—'} hint={`${s?.payments_month_count ?? 0} registrados`} onPress={() => router.push('/pagos')} />
        <StatTile label="Reservas hoy" value={s?.today_bookings ?? '—'} hint={`${s?.today_appointments ?? 0} sesiones · ${s?.pending_bookings ?? 0} por confirmar`} highlight={!!s?.pending_bookings} onPress={() => router.push('/agenda')} />
        <StatTile label="Programadas" value={s?.upcoming_appointments ?? '—'} hint="sesiones próximas" onPress={() => router.push('/agenda')} />
        <StatTile label="Rutinas asignadas" value={s?.active_assignments ?? '—'} hint={`${s?.sessions_completed_7d ?? 0} completadas en 7 días`} onPress={() => router.push('/rutinas')} />
        <StatTile label="Mensajes" value={s?.unread_messages ?? '—'} hint="sin leer" highlight={!!s?.unread_messages} onPress={() => router.push('/mensajes')} />
        <StatTile label="Eliminaciones" value={s?.pending_deletions ?? '—'} hint="solicitudes" highlight={!!s?.pending_deletions} onPress={() => router.push('/eliminaciones')} />
      </View>

      <SectionTitle>SESIONES DE HOY</SectionTitle>
      {(data.data?.today ?? []).filter((a) => a.status !== 'cancelada').map((a) => (
        <ListItem key={a.id} title={`${formatDateTime(a.starts_at)} · ${a.title}`}
          subtitle={`${a.bookings.filter((b) => b.status !== 'cancelada').length}/${a.capacity} plazas`}
          onPress={() => router.push({ pathname: '/sesion/[id]', params: { id: a.id } })} />
      ))}
      {data.data && data.data.today.length === 0 ? <Body muted>No hay sesiones programadas hoy.</Body> : null}

      <SectionTitle>ENTRENAMIENTOS RECIENTES</SectionTitle>
      {(data.data?.sessions ?? []).slice(0, 8).map((x) => (
        <ListItem key={x.id} title={x.client?.profile?.full_name ?? 'Cliente'}
          subtitle={`${x.template?.name ?? 'Rutina'} · ${x.status === 'completada' ? 'Completado' : x.status === 'abandonada' ? 'No completado' : 'En curso'} · ${formatDateTime(x.started_at)}${x.rpe ? ' · RPE ' + x.rpe : ''}`}
          onPress={() => router.push({ pathname: '/cliente/[id]', params: { id: x.client_id } })} />
      ))}
    </Screen>
  );
}
