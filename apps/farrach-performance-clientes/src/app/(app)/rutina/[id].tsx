import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Badge, Body, Button, Caption, Card, Chips, ErrorBanner, Heading, Loading, Notice, Row, Screen, SectionTitle,
  Spacer, Title, allowedIntensities, categoryLabel, formatDuration, intensityLabel, levelLabel, planDurationS,
  planFromAssignment, spacing, useLoader, type IntensityLevel,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';
import { BackHeader } from '@/components/Header';
import { MediaImage } from '@/components/MediaImage';
import { ExerciseCard } from '@/components/ExerciseCard';

const INTENSITY_HINT: Record<IntensityLevel, string> = {
  suave: 'Más descanso y tramos de trabajo más cortos. Ideal para técnica y recuperación.',
  fuerte: 'La configuración programada por tu entrenador.',
  extremo: 'Descansos más cortos. Solo si tu entrenador lo ha autorizado.',
};

export default function RutinaDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const { client, settings } = useClient();
  const a = useLoader(() => api.assignment(id), [id]);
  const allowed = allowedIntensities(client?.max_intensity ?? 'fuerte');
  const [intensity, setIntensity] = useState<IntensityLevel>('fuerte');
  const [error, setError] = useState<string | null>(null);

  if (a.loading) return <Loading />;
  if (!a.data) return <Screen><BackHeader /><ErrorBanner message={a.error ?? 'Rutina no disponible'} onRetry={a.refresh} /></Screen>;
  const r = a.data;
  const plan = planFromAssignment(r, intensity, settings?.intensity_presets);

  const start = async () => {
    setError(null);
    try {
      const sessionId = await api.startSession(r.id, intensity);
      router.push({ pathname: '/entrenar/[id]', params: { id: r.id, session: sessionId, intensity } });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Screen padded={false} refreshing={a.refreshing} onRefresh={a.refresh}>
      <BackHeader title="Rutina" />
      <MediaImage path={r.template.cover_path} style={{ height: 190 }} icon={r.template.category === 'fuerza' ? 'dumbbell' : 'glove'} />
      <View style={{ padding: spacing.lg }}>
        <Row><Badge label={categoryLabel[r.template.category]} /><Badge label={levelLabel[r.template.level]} tone="muted" /></Row>
        <Spacer h={10} />
        <Title>{r.template.name.toUpperCase()}</Title>
        {r.template.goal ? <Body muted style={{ marginTop: 4 }}>Objetivo: {r.template.goal}</Body> : null}
        {r.template.description ? <Body style={{ marginTop: 8 }}>{r.template.description}</Body> : null}
        {r.coach_notes ? <Notice>{`Tu entrenador: ${r.coach_notes}`}</Notice> : null}

        <SectionTitle>CONFIGURACIÓN</SectionTitle>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View2 label="TRABAJO" value={`${plan.workS} s`} />
            <View2 label="DESCANSO" value={`${plan.restS} s`} />
            <View2 label="CICLOS" value={`${plan.cycles}`} />
            <View2 label="TOTAL" value={formatDuration(planDurationS(plan))} />
          </Row>
        </Card>

        <SectionTitle>INTENSIDAD</SectionTitle>
        <Chips<IntensityLevel>
          value={intensity} onChange={setIntensity}
          options={(['suave', 'fuerte', 'extremo'] as const).map((v) => ({ value: v, label: intensityLabel[v] }))}
          disabledValues={(['suave', 'fuerte', 'extremo'] as const).filter((v) => !allowed.includes(v))}
        />
        <Caption style={{ marginTop: 8, letterSpacing: 0.3 }}>{INTENSITY_HINT[intensity]}</Caption>
        {!allowed.includes('extremo') ? <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>EXTREMO requiere autorización de tu entrenador.</Caption> : null}

        <SectionTitle>EJERCICIOS ({r.template.exercises.length})</SectionTitle>
        {r.template.exercises.map((x, i) => (
          <ExerciseCard key={x.id} item={x} index={i} seconds={plan.exercises[i]?.workS}
            onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: x.exercise_id, video: x.video_path ?? '' } })} />
        ))}
        <Spacer h={16} />
        <ErrorBanner message={error} />
        <Button title="INICIAR ENTRENAMIENTO" onPress={start} disabled={r.template.exercises.length === 0} />
        <Spacer h={8} />
        <Caption style={{ textAlign: 'center', letterSpacing: 0.4 }}>TÉCNICA ANTES QUE INTENSIDAD. Detente si sientes dolor o mareo.</Caption>
        <Spacer h={spacing.xxl} />
      </View>
    </Screen>
  );
}

function View2({ label, value }: { label: string; value: string }) {
  return (
    <Row gap={0} style={{ flexDirection: 'column', alignItems: 'center' }}>
      <Caption>{label}</Caption>
      <Heading style={{ marginTop: 4 }}>{value}</Heading>
    </Row>
  );
}
