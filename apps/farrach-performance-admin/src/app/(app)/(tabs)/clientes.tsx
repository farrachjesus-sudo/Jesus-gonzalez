import { useState } from 'react';
import { router } from 'expo-router';
import {
  Badge, Button, Chips, Empty, ErrorBanner, Field, ListItem, Row, Screen, Spacer, Title, accountStatusLabel,
  modalityLabel, useLoader, useRealtime, useSessionUser, type AccountStatus,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';

type F = 'todos' | AccountStatus;

export default function Clientes() {
  const api = useApi();
  const { client: db } = useSessionUser();
  const list = useLoader(() => api.clients(), []);
  useRealtime(db, 'clientes', [{ table: 'clients' }], list.reload);
  const [q, setQ] = useState('');
  const [f, setF] = useState<F>('todos');
  const rows = (list.data ?? []).filter((c) => (f === 'todos' || c.status === f) &&
    (!q.trim() || `${c.profile?.full_name} ${c.profile?.email} ${c.profile?.phone}`.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>CLIENTES</Title>
        <Button small title="+ NUEVO" onPress={() => router.push('/cliente-nuevo')} />
      </Row>
      <Spacer h={12} />
      <Field label="Buscar" value={q} onChangeText={setQ} placeholder="Nombre, correo o teléfono" />
      <Chips<F> value={f} onChange={setF} options={[{ value: 'todos', label: 'Todos' }, { value: 'activa', label: 'Activos' }, { value: 'pendiente', label: 'Pendientes' }, { value: 'suspendida', label: 'Suspendidos' }]} />
      <Spacer h={12} />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {rows.map((c) => (
        <ListItem key={c.id} title={c.profile?.full_name || c.profile?.email || 'Sin nombre'}
          subtitle={`${c.profile?.email ?? ''} · ${modalityLabel[c.modality]}`}
          right={<Badge label={accountStatusLabel[c.status]} tone={c.status === 'activa' ? 'success' : c.status === 'suspendida' ? 'danger' : 'warning'} />}
          onPress={() => router.push({ pathname: '/cliente/[id]', params: { id: c.id } })} />
      ))}
      {!list.loading && rows.length === 0 ? <Empty title="Sin clientes" message="Las solicitudes de inscripción aparecen en Más › Inscripciones." /> : null}
    </Screen>
  );
}
