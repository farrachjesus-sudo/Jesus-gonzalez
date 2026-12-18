import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  BarChart, Body, Button, Caption, Card, Chips, ErrorBanner, Heading, LineChart, ListItem, Row, Screen, SectionTitle,
  Spacer, StatTile, Title, bucketize, categoryLabel, formatDate, formatDuration, spacing, useLoader, useRealtime,
  useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { MediaImage } from '@/components/MediaImage';

export default function Evolucion() {
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [uploading, setUploading] = useState(false);
  const data = useLoader(async () => {
    const [sessions, progress, photos, lifts, bookings] = await Promise.all([
      api.sessions(200), api.progress(), api.photos(), api.liftHistory(), api.myBookings(),
    ]);
    return { sessions, progress, photos, lifts, attended: bookings.filter((b) => b.status === 'asistio').length };
  }, []);
  useRealtime(db, 'evolucion', [{ table: 'workout_sessions', filter: `client_id=eq.${userId}` }], data.reload);

  const d = data.data;
  const done = (d?.sessions ?? []).filter((s) => s.status === 'completada');
  const totalSec = done.reduce((s, x) => s + (x.total_seconds ?? 0), 0);
  const weights = (d?.progress ?? []).filter((p) => p.body_weight_kg != null).slice(0, 12).reverse()
    .map((p) => ({ label: formatDate(p.recorded_on + 'T12:00:00', { year: undefined }), value: Number(p.body_weight_kg) }));
  const best = new Map<string, number>();
  for (const l of d?.lifts ?? []) {
    const n = l.exercise?.name; if (!n || l.weight_kg == null) continue;
    best.set(n, Math.max(best.get(n) ?? 0, Number(l.weight_kg)));
  }

  const addPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [3, 4] });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    try {
      await api.uploadPhoto(res.assets[0].uri, res.assets[0].mimeType ?? 'image/jpeg');
      data.reload();
    } catch (e) { Alert.alert('No se pudo subir la foto', (e as Error).message); }
    finally { setUploading(false); }
  };

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <Title>MI EVOLUCIÓN</Title>
      <Body muted style={{ marginTop: 4 }}>Tu progreso. Nuestra metodología.</Body>
      <ErrorBanner message={data.error} onRetry={data.refresh} />
      <Spacer h={16} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <StatTile label="Entrenamientos" value={done.length} highlight />
        <StatTile label="Tiempo activo" value={formatDuration(totalSec)} />
        <StatTile label="Asistencias" value={d?.attended ?? 0} />
        <StatTile label="Peso actual" value={weights.length ? `${weights[weights.length - 1].value} kg` : '—'} />
      </View>

      <SectionTitle action={<Chips value={range} onChange={setRange} options={[{ value: 'week', label: 'Semanal' }, { value: 'month', label: 'Mensual' }]} />}>
        ENTRENAMIENTOS
      </SectionTitle>
      <Card><BarChart data={bucketize(done.map((s) => s.finished_at ?? s.started_at), range, range === 'week' ? 8 : 6)} /></Card>

      <SectionTitle action={<Button small variant="outline" title="REGISTRAR" onPress={() => router.push('/progreso-nuevo')} />}>
        PESO CORPORAL
      </SectionTitle>
      <Card>{weights.length ? <LineChart points={weights} unit=" kg" /> : <Body muted>Registra tu peso y medidas para ver tu evolución.</Body>}</Card>

      {best.size ? (
        <>
          <SectionTitle>MEJORES CARGAS</SectionTitle>
          {[...best.entries()].slice(0, 8).map(([n, kg]) => (
            <Row key={n} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <Body>{n}</Body><Heading>{kg} kg</Heading>
            </Row>
          ))}
        </>
      ) : null}

      {(d?.progress ?? []).length ? (
        <>
          <SectionTitle>MEDIDAS Y PRUEBAS</SectionTitle>
          {(d?.progress ?? []).slice(0, 10).map((p) => (
            <ListItem key={p.id} title={formatDate(p.recorded_on + 'T12:00:00')} subtitle={[
              p.body_weight_kg != null ? `${p.body_weight_kg} kg` : null, p.body_fat_pct != null ? `${p.body_fat_pct}% grasa` : null,
              p.waist_cm != null ? `cintura ${p.waist_cm} cm` : null, p.test_name ? `${p.test_name}: ${p.test_value ?? ''} ${p.test_unit ?? ''}` : null,
            ].filter(Boolean).join(' · ') || 'Registro'} />
          ))}
        </>
      ) : null}

      <SectionTitle action={<Button small variant="outline" title="AÑADIR" loading={uploading} onPress={addPhoto} />}>FOTOS DE PROGRESO</SectionTitle>
      <Caption style={{ letterSpacing: 0.3, marginBottom: 8 }}>Privadas: solo tú y tu entrenador podéis verlas.</Caption>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {(d?.photos ?? []).map((p) => (
          <Pressable key={p.id} style={{ width: '31%' }} onLongPress={() => Alert.alert('Eliminar foto', '¿Eliminar esta foto de progreso?', [
            { text: 'Cancelar' }, { text: 'Eliminar', style: 'destructive', onPress: async () => { await api.deletePhoto(p); data.reload(); } },
          ])} accessibilityLabel={`Foto del ${formatDate(p.taken_on)}. Mantén pulsado para eliminar.`}>
            <MediaImage bucket="progress-photos" path={p.storage_path} icon="camera" style={{ aspectRatio: 3 / 4, borderRadius: 8 }} />
            <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>{formatDate(p.taken_on + 'T12:00:00')}</Caption>
          </Pressable>
        ))}
      </View>

      <SectionTitle>HISTORIAL</SectionTitle>
      {(d?.sessions ?? []).slice(0, 20).map((s) => (
        <ListItem key={s.id} title={s.template?.name ?? 'Entrenamiento'}
          subtitle={`${formatDate(s.started_at)} · ${s.status === 'completada' ? 'Completado' : s.status === 'abandonada' ? 'No completado' : 'En curso'}${s.total_seconds ? ' · ' + formatDuration(s.total_seconds) : ''}${s.template ? ' · ' + categoryLabel[s.template.category] : ''}`} />
      ))}
    </Screen>
  );
}
