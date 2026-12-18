import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Caption, Chips, ErrorBanner, Field, Row, Screen, SectionTitle, Title, categoryLabel, spacing, todayCR, useLoader, type AppointmentMode, type WorkoutCategory } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Crear sesión: individual (1 plaza) o grupal (2 a 6 plazas). Opción de repetir semanalmente. */
export default function SesionNueva() {
  const api = useApi();
  const clients = useLoader(() => api.clients(), []);
  const [mode, setMode] = useState<AppointmentMode>('grupal');
  const [title, setTitle] = useState('Boxeo técnico');
  const [category, setCategory] = useState<WorkoutCategory | null>('boxeo');
  const [date, setDate] = useState(todayCR());
  const [time, setTime] = useState('18:00');
  const [minutes, setMinutes] = useState('60');
  const [capacity, setCapacity] = useState('6');
  const [client, setClient] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [repeat, setRepeat] = useState('1');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{1,2}:\d{2}$/.test(time)) { setError('Fecha AAAA-MM-DD y hora HH:MM.'); return; }
    // Hora local de Costa Rica (UTC-6)
    const [hh, mm] = time.split(':').map(Number);
    const start = new Date(`${date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-06:00`);
    const dur = Number(minutes);
    const cap = mode === 'individual' ? 1 : Number(capacity);
    const weeks = Number(repeat);
    if (Number.isNaN(start.getTime()) || start < new Date()) { setError('La sesión debe ser en el futuro.'); return; }
    if (!(dur >= 15 && dur <= 360)) { setError('Duración entre 15 y 360 minutos.'); return; }
    if (mode === 'grupal' && !(cap >= 2 && cap <= 6)) { setError('Los grupos son de 2 a 6 personas.'); return; }
    if (!(weeks >= 1 && weeks <= 12)) { setError('Repetición entre 1 y 12 semanas.'); return; }
    try {
      let first = '';
      for (let w = 0; w < weeks; w++) {
        const s = new Date(start.getTime() + w * 7 * 86400_000);
        const id = await api.createAppointment({ title: title.trim(), mode, category, starts_at: s, ends_at: new Date(s.getTime() + dur * 60_000), capacity: cap, client_id: mode === 'individual' ? client : null, location: location.trim() || null, notes: null });
        if (!first) first = id;
        if (mode === 'individual' && client) await api.addBooking(id, client);
      }
      router.replace({ pathname: '/sesion/[id]', params: { id: first } });
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Nueva sesión" />
      <Title>NUEVA SESIÓN</Title>
      <SectionTitle>MODALIDAD</SectionTitle>
      <Chips<AppointmentMode> value={mode} onChange={setMode} options={[{ value: 'individual', label: 'Individual 1:1' }, { value: 'grupal', label: 'Grupo reducido (máx. 6)' }]} />
      <SectionTitle>DETALLES</SectionTitle>
      <Field label="Título" value={title} onChangeText={setTitle} />
      <Chips<WorkoutCategory> value={category} onChange={setCategory} options={(['boxeo', 'fuerza', 'hiit', 'preparacion_fisica', 'funcional'] as const).map((c) => ({ value: c, label: categoryLabel[c] }))} />
      <Row gap={spacing.sm} style={{ marginTop: 12 }}>
        <View style={{ flex: 1.4 }}><Field label="Fecha (AAAA-MM-DD)" value={date} onChangeText={setDate} /></View>
        <View style={{ flex: 1 }}><Field label="Hora" value={time} onChangeText={setTime} /></View>
      </Row>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Duración (min)" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" /></View>
        {mode === 'grupal' ? <View style={{ flex: 1 }}><Field label="Plazas (2-6)" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" /></View> : null}
        <View style={{ flex: 1 }}><Field label="Repetir (semanas)" value={repeat} onChangeText={setRepeat} keyboardType="number-pad" /></View>
      </Row>
      <Field label="Lugar" value={location} onChangeText={setLocation} />
      {mode === 'individual' ? (
        <>
          <Caption style={{ marginBottom: 8 }}>CLIENTE (OPCIONAL: SI LO ELIGES, LA PLAZA QUEDA CONFIRMADA)</Caption>
          <Chips<string> value={client} onChange={(v) => setClient(v === client ? null : v)} options={(clients.data ?? []).filter((c) => c.status === 'activa').map((c) => ({ value: c.id, label: c.profile?.full_name || 'Cliente' }))} />
        </>
      ) : null}
      <ErrorBanner message={error} />
      <Button title="CREAR SESIÓN" onPress={save} style={{ marginTop: 16 }} />
    </Screen>
  );
}
