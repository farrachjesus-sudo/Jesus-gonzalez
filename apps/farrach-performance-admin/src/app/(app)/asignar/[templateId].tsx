import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Body, Button, Caption, Chips, ErrorBanner, Field, Loading, Notice, Row, Screen, SectionTitle, Spacer, Title, spacing, todayCR, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Asignar una rutina a un cliente con ajustes individuales opcionales. */
export default function Asignar() {
  const { templateId, clientId } = useLocalSearchParams<{ templateId: string; clientId?: string }>();
  const api = useApi();
  const data = useLoader(async () => ({ t: await api.template(templateId), clients: await api.clients() }), [templateId]);
  const [client, setClient] = useState<string | null>(clientId || null);
  const [date, setDate] = useState(todayCR());
  const [work, setWork] = useState(''); const [rest, setRest] = useState(''); const [cycles, setCycles] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (data.loading) return <Loading />;
  const t = data.data?.t;
  const clients = (data.data?.clients ?? []).filter((c) => c.status === 'activa' && (!t?.client_id || c.id === t.client_id));
  const n = (s: string) => (s.trim() ? Number(s) : null);

  const save = async () => {
    setError(null);
    if (!client) { setError('Selecciona un cliente.'); return; }
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError('Fecha con formato AAAA-MM-DD.'); return; }
    const w = n(work), r = n(rest), c = n(cycles);
    if ((w !== null && !(w >= 5 && w <= 900)) || (r !== null && !(r >= 0 && r <= 600)) || (c !== null && !(c >= 1 && c <= 30))) { setError('Ajustes fuera de rango.'); return; }
    try {
      await api.assign({ template_id: templateId, client_id: client, scheduled_date: date || null, work_s: w, rest_s: r, cycles: c, coach_notes: notes.trim() || null });
      router.replace({ pathname: '/cliente/[id]', params: { id: client } });
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Asignar rutina" />
      <Title>{t?.name}</Title>
      <Body muted>Base: {t?.work_s} s trabajo · {t?.rest_s} s descanso · {t?.cycles} ciclos</Body>
      <SectionTitle>CLIENTE</SectionTitle>
      {clients.length === 0 ? <Notice tone="danger">No hay clientes activos disponibles para esta rutina.</Notice> : (
        <Chips<string> value={client} onChange={setClient} options={clients.map((c) => ({ value: c.id, label: c.profile?.full_name || c.profile?.email || 'Cliente' }))} />
      )}
      <SectionTitle>FECHA PROGRAMADA</SectionTitle>
      <Field label="Fecha (AAAA-MM-DD)" value={date} onChangeText={setDate} hint="Déjala vacía para una rutina sin fecha." />
      <SectionTitle>AJUSTES INDIVIDUALES (OPCIONAL)</SectionTitle>
      <Caption style={{ letterSpacing: 0.3, marginBottom: 8 }}>Sustituyen los tiempos de la rutina solo para este cliente.</Caption>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Trabajo (s)" keyboardType="number-pad" value={work} onChangeText={setWork} placeholder={String(t?.work_s ?? '')} /></View>
        <View style={{ flex: 1 }}><Field label="Descanso (s)" keyboardType="number-pad" value={rest} onChangeText={setRest} placeholder={String(t?.rest_s ?? '')} /></View>
        <View style={{ flex: 1 }}><Field label="Ciclos" keyboardType="number-pad" value={cycles} onChangeText={setCycles} placeholder={String(t?.cycles ?? '')} /></View>
      </Row>
      <Field label="Nota para el cliente" value={notes} onChangeText={setNotes} multiline placeholder="Ej.: prioriza la técnica en el cross" />
      <ErrorBanner message={error ?? data.error} />
      <Spacer h={8} />
      <Button title="ASIGNAR Y NOTIFICAR" onPress={save} />
      <Caption style={{ textAlign: 'center', marginTop: 8, letterSpacing: 0.3 }}>El cliente recibirá la notificación «NUEVA RUTINA».</Caption>
    </Screen>
  );
}
