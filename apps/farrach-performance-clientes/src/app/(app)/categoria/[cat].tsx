import { router, useLocalSearchParams } from 'expo-router';
import {
  Body, Empty, ErrorBanner, ListItem, Screen, SectionTitle, Title, categoryLabel, levelLabel, useLoader,
  type WorkoutCategory,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

const INTRO: Record<WorkoutCategory, string> = {
  boxeo: 'Fundamentos del boxeo técnico: guardia, golpes, defensa, desplazamientos y combinaciones.',
  fuerza: 'Fuerza e hipertrofia con programas estructurados y control de cargas.',
  hiit: 'Entrenamiento por intervalos de alta intensidad, siempre adaptado a tu nivel.',
  preparacion_fisica: 'Resistencia, coordinación, velocidad, agilidad, movilidad y estabilidad.',
  funcional: 'Movilidad y control corporal para entrenar con seguridad.',
};

export default function Categoria() {
  const { cat } = useLocalSearchParams<{ cat: WorkoutCategory }>();
  const api = useApi();
  const data = useLoader(async () => {
    const [routines, library] = await Promise.all([api.assignments(cat), api.library(cat)]);
    // HIIT y funcional comparten la biblioteca de ejercicios funcionales
    const extra = cat === 'hiit' ? await api.library('funcional') : [];
    return { routines, library: [...library, ...extra] };
  }, [cat]);
  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <BackHeader title={categoryLabel[cat]} />
      <Title>{categoryLabel[cat].toUpperCase()}</Title>
      <Body muted style={{ marginTop: 6 }}>{INTRO[cat]}</Body>
      <ErrorBanner message={data.error} onRetry={data.refresh} />
      <SectionTitle>MIS RUTINAS</SectionTitle>
      {data.data?.routines.map((a) => (
        <ListItem key={a.id} title={a.template.name} subtitle={`${levelLabel[a.template.level]} · ${a.template.exercises.length} ejercicios`}
          onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: a.id } })} />
      ))}
      {data.data && data.data.routines.length === 0 ? <Body muted>Todavía no tienes rutinas de esta área.</Body> : null}
      <SectionTitle>BIBLIOTECA DE EJERCICIOS</SectionTitle>
      {data.data?.library.map((e) => (
        <ListItem key={e.id} title={e.name} subtitle={e.description ?? levelLabel[e.level]}
          onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: e.id } })} />
      ))}
      {data.data && data.data.library.length === 0 ? <Empty title="Biblioteca en preparación" /> : null}
    </Screen>
  );
}
