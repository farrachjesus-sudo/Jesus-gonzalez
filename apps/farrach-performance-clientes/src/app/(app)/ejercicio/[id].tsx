import { useLocalSearchParams } from 'expo-router';
import { Badge, Body, Card, ErrorBanner, Heading, Loading, Notice, Row, Screen, SectionTitle, Spacer, Title, levelLabel, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';
import { MediaImage } from '@/components/MediaImage';
import { ExerciseVideo } from '@/components/ExerciseVideo';

export default function Ejercicio() {
  const { id, video } = useLocalSearchParams<{ id: string; video?: string }>();
  const api = useApi();
  const e = useLoader(() => api.exercise(id), [id]);
  if (e.loading) return <Loading />;
  if (!e.data) return <Screen><BackHeader /><ErrorBanner message={e.error} onRetry={e.refresh} /></Screen>;
  const x = e.data;
  const videoPath = video || x.video_path;
  const defaults = [
    x.default_sets ? `${x.default_sets} series` : null, x.default_reps ? `${x.default_reps} repeticiones` : null,
    x.default_weight_kg ? `${Number(x.default_weight_kg)} kg` : null, x.default_duration_s ? `${x.default_duration_s} s` : null,
    x.default_rest_s != null ? `descanso ${x.default_rest_s} s` : null,
  ].filter(Boolean).join(' · ');
  return (
    <Screen edges={['top']}>
      <BackHeader title="Ejercicio" />
      {videoPath ? <ExerciseVideo path={videoPath} /> : <MediaImage path={x.image_path} style={{ height: 200, borderRadius: 12 }} />}
      <Spacer h={16} />
      <Row><Badge label={levelLabel[x.level]} /></Row>
      <Spacer h={8} />
      <Title>{x.name.toUpperCase()}</Title>
      {x.description ? <Body muted style={{ marginTop: 6 }}>{x.description}</Body> : null}
      {defaults ? <Body style={{ marginTop: 8 }}>{defaults}</Body> : null}
      <SectionTitle>TÉCNICA</SectionTitle>
      <Card><Body>{x.instructions ?? 'Tu entrenador te explicará la ejecución.'}</Body></Card>
      {x.common_errors ? (<><SectionTitle>ERRORES HABITUALES</SectionTitle><Card><Body>{x.common_errors}</Body></Card></>) : null}
      {x.notes ? (<><SectionTitle>OBSERVACIONES DEL ENTRENADOR</SectionTitle><Notice>{x.notes}</Notice></>) : null}
      <Spacer h={16} />
      <Heading style={{ textAlign: 'center', fontSize: 12, letterSpacing: 3 }}>TÉCNICA ANTES QUE INTENSIDAD.</Heading>
    </Screen>
  );
}

