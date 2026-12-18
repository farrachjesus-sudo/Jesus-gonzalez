import { useState } from 'react';
import { router } from 'expo-router';
import {
  Body, Chips, Empty, ErrorBanner, ListItem, Screen, Spacer, Title, categoryLabel, formatDate, formatDuration,
  levelLabel, planDurationS, planFromAssignment, useLoader, useRealtime, useSessionUser, type WorkoutCategory,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';

type Filter = 'todas' | WorkoutCategory;

export default function Rutinas() {
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const { settings } = useClient();
  const [filter, setFilter] = useState<Filter>('todas');
  const list = useLoader(() => api.assignments(), []);
  useRealtime(db, 'rutinas', [{ table: 'workout_assignments', filter: `client_id=eq.${userId}` }, { table: 'workout_templates' }, { table: 'workout_template_exercises' }], list.reload);

  const rows = (list.data ?? []).filter((a) => filter === 'todas' || a.template.category === filter);
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <Title>MIS RUTINAS</Title>
      <Body muted style={{ marginTop: 4 }}>Planificación personalizada por tu entrenador.</Body>
      <Spacer h={16} />
      <Chips<Filter>
        value={filter} onChange={setFilter}
        options={[{ value: 'todas', label: 'Todas' }, ...(['boxeo', 'fuerza', 'hiit', 'preparacion_fisica', 'funcional'] as const).map((c) => ({ value: c, label: categoryLabel[c] }))]}
      />
      <Spacer h={16} />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {rows.map((a) => {
        const plan = planFromAssignment(a, 'fuerte', settings?.intensity_presets);
        return (
          <ListItem key={a.id}
            title={a.template.name}
            subtitle={`${categoryLabel[a.template.category]} · ${levelLabel[a.template.level]} · ${formatDuration(planDurationS(plan))} · ${a.template.exercises.length} ejercicios${a.scheduled_date ? ' · ' + formatDate(a.scheduled_date + 'T12:00:00') : ''}`}
            onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: a.id } })}
          />
        );
      })}
      {!list.loading && rows.length === 0 ? <Empty title="No hay rutinas en esta sección" message="Cuando tu entrenador te asigne una rutina aparecerá aquí." /> : null}
    </Screen>
  );
}
