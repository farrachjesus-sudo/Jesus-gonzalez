import { useState } from 'react';
import { router } from 'expo-router';
import { Badge, Chips, Empty, ErrorBanner, ListItem, Screen, Spacer, Title, formatCRC, formatDate, modalityLabel, registrationStatusLabel, useLoader, useRealtime, useSessionUser, type RegistrationStatus } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

type F = 'abiertas' | 'confirmada' | 'cerradas';
const MAP: Record<F, RegistrationStatus[]> = {
  abiertas: ['solicitada', 'pendiente_pago', 'pago_registrado'], confirmada: ['confirmada'], cerradas: ['rechazada', 'cancelada'],
};

export default function Inscripciones() {
  const api = useApi();
  const { client: db } = useSessionUser();
  const [f, setF] = useState<F>('abiertas');
  const list = useLoader(() => api.registrations(MAP[f]), [f]);
  useRealtime(db, 'regs', [{ table: 'registration_requests' }], list.reload);
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <BackHeader title="Inscripciones" />
      <Title>SOLICITUDES</Title>
      <Spacer h={12} />
      <Chips<F> value={f} onChange={setF} options={[{ value: 'abiertas', label: 'Abiertas' }, { value: 'confirmada', label: 'Confirmadas' }, { value: 'cerradas', label: 'Rechazadas / canceladas' }]} />
      <Spacer h={12} />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {(list.data ?? []).map((r) => (
        <ListItem key={r.id} title={r.full_name} subtitle={`${formatDate(r.created_at)} · ${modalityLabel[r.modality]} · ${formatCRC(r.fee_crc)}`}
          right={<Badge label={registrationStatusLabel[r.status]} tone={r.status === 'pago_registrado' || r.status === 'confirmada' ? 'success' : r.status === 'rechazada' || r.status === 'cancelada' ? 'danger' : 'warning'} />}
          onPress={() => router.push({ pathname: '/inscripcion/[id]', params: { id: r.id } })} />
      ))}
      {!list.loading && (list.data ?? []).length === 0 ? <Empty title="Sin solicitudes" /> : null}
    </Screen>
  );
}
