import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Body, Button, Chips, Empty, ErrorBanner, ListItem, Notice, Row, Screen, Spacer, Title, categoryLabel, levelLabel,
  useLoader, useRealtime, useSessionUser, type WorkoutCategory,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';

type F = 'todas' | WorkoutCategory;

export default function Rutinas() {
  const api = useApi();
  const { client: db } = useSessionUser();
  const { asignarA } = useLocalSearchParams<{ asignarA?: string }>();
  const [f, setF] = useState<F>('todas');
  const list = useLoader(() => api.templates(), []);
  useRealtime(db, 'tpl', [{ table: 'workout_templates' }], list.reload);
  const rows = (list.data ?? []).filter((t) => (f === 'todas' || t.category === f) && (!asignarA || !t.client_id || t.client_id === asignarA));
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>RUTINAS</Title>
        <Button small title="+ CREAR" onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: 'nueva', clientId: asignarA ?? '' } })} />
      </Row>
      {asignarA ? <Notice>Elige la rutina que quieres asignar o crea una nueva para este cliente.</Notice> : <Body muted style={{ marginTop: 4 }}>Plantillas generales y rutinas individuales.</Body>}
      <Spacer h={12} />
      <Chips<F> value={f} onChange={setF} options={[{ value: 'todas', label: 'Todas' }, ...(['boxeo', 'fuerza', 'hiit', 'preparacion_fisica', 'funcional'] as const).map((c) => ({ value: c, label: categoryLabel[c] }))]} />
      <Spacer h={12} />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {rows.map((t) => (
        <ListItem key={t.id} title={t.name}
          subtitle={`${categoryLabel[t.category]} · ${levelLabel[t.level]} · ${t.exercises[0]?.count ?? 0} ejercicios · ${t.work_s}/${t.rest_s} s × ${t.cycles}${t.client ? ' · Individual: ' + (t.client.profile?.full_name ?? '') : ' · General'}`}
          onPress={() => asignarA
            ? router.push({ pathname: '/asignar/[templateId]', params: { templateId: t.id, clientId: asignarA } })
            : router.push({ pathname: '/rutina/[id]', params: { id: t.id } })} />
      ))}
      {!list.loading && rows.length === 0 ? <Empty title="Sin rutinas" message="Crea tu primera rutina de boxeo, fuerza o HIIT." /> : null}
    </Screen>
  );
}
