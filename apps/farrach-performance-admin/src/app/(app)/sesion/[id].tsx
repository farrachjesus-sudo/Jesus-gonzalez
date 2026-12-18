import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  Badge, Body, Button, Caption, Card, Chips, ErrorBanner, Heading, Loading, Row, Screen, SectionTitle, Spacer, Title,
  appointmentModeLabel, bookingStatusLabel, formatDateTime, formatTime, spacing, useLoader, useRealtime, useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function SesionDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const { client: db } = useSessionUser();
  const a = useLoader(() => api.appointment(id), [id]);
  const clients = useLoader(() => api.clients(), []);
  const [add, setAdd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useRealtime(db, `ses-${id}`, [{ table: 'appointment_bookings', filter: `appointment_id=eq.${id}` }], a.reload);
  if (a.loading) return <Loading />;
  if (!a.data) return <Screen><BackHeader /><ErrorBanner message={a.error} /></Screen>;
  const x = a.data;
  const active = x.bookings.filter((b) => ['solicitada', 'confirmada', 'asistio'].includes(b.status));
  const run = async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); a.reload(); } catch (e) { setError((e as Error).message); } };
  const candidates = (clients.data ?? []).filter((c) => c.status === 'activa' && !active.some((b) => b.client_id === c.id));

  return (
    <Screen refreshing={a.refreshing} onRefresh={a.refresh}>
      <BackHeader title="Sesión" />
      <Row><Badge label={appointmentModeLabel[x.mode]} /><Badge label={x.status} tone={x.status === 'programada' ? 'success' : 'muted'} /></Row>
      <Spacer h={8} />
      <Title>{x.title}</Title>
      <Body muted>{formatDateTime(x.starts_at)} – {formatTime(x.ends_at)}{x.location ? ` · ${x.location}` : ''}</Body>
      <Heading style={{ marginTop: 8 }}>{active.length}/{x.capacity} plazas ocupadas</Heading>
      <ErrorBanner message={error} />
      <SectionTitle>PARTICIPANTES</SectionTitle>
      {x.bookings.map((b) => (
        <Card key={b.id} style={{ marginBottom: spacing.sm, opacity: b.status === 'cancelada' ? 0.5 : 1 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Heading>{b.client?.profile?.full_name ?? 'Cliente'}</Heading>
              <Caption style={{ letterSpacing: 0.3 }}>{bookingStatusLabel[b.status]}</Caption>
            </View>
          </Row>
          {x.status !== 'cancelada' && b.status !== 'cancelada' ? (
            <Row style={{ marginTop: 8, flexWrap: 'wrap' }}>
              {b.status === 'solicitada' ? <Button small title="CONFIRMAR" onPress={() => run(() => api.setBooking(b.id, 'confirmada'))} /> : null}
              <Button small variant="outline" title="ASISTIÓ" onPress={() => run(() => api.setBooking(b.id, 'asistio'))} />
              <Button small variant="ghost" title="NO ASISTIÓ" onPress={() => run(() => api.setBooking(b.id, 'no_asistio'))} />
              <Button small variant="danger" title="CANCELAR" onPress={() => run(() => api.setBooking(b.id, 'cancelada'))} />
            </Row>
          ) : null}
        </Card>
      ))}
      {x.bookings.length === 0 ? <Body muted>Sin reservas todavía.</Body> : null}
      {x.status === 'programada' && active.length < x.capacity && candidates.length ? (
        <>
          <SectionTitle>AÑADIR CLIENTE</SectionTitle>
          <Chips<string> value={add} onChange={setAdd} options={candidates.map((c) => ({ value: c.id, label: c.profile?.full_name || 'Cliente' }))} />
          <Spacer h={8} />
          <Button small title="AÑADIR Y CONFIRMAR" disabled={!add} onPress={() => run(async () => { await api.addBooking(id, add!); setAdd(null); })} />
        </>
      ) : null}
      {x.status === 'programada' ? (
        <>
          <Spacer h={24} />
          <Button variant="outline" title="MARCAR COMO COMPLETADA" onPress={() => run(() => api.completeAppointment(id))} />
          <Spacer h={8} />
          <Button variant="danger" title="CANCELAR SESIÓN" onPress={() => Alert.alert('Cancelar sesión', 'Se cancelarán todas las reservas y se avisará a los clientes.', [
            { text: 'Volver' }, { text: 'Cancelar sesión', style: 'destructive', onPress: () => run(() => api.cancelAppointment(id)) },
          ])} />
        </>
      ) : null}
    </Screen>
  );
}
