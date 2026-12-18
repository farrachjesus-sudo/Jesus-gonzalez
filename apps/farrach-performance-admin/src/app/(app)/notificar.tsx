import { useState } from 'react';
import { Alert } from 'react-native';
import { Body, Button, Chips, ErrorBanner, Field, Notice, Screen, SectionTitle, Title, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

const TEMPLATES = [
  { t: 'FARRACH PERFORMANCE', b: 'Tu entrenamiento está preparado.' },
  { t: 'HOY ENTRENAS', b: 'Consulta tu sesión programada.' },
  { t: 'NUEVA RUTINA', b: 'Tu entrenador ha actualizado tu planificación.' },
  { t: 'CAMBIO DE HORARIO', b: 'Revisa el calendario: hay cambios en las sesiones.' },
];

export default function Notificar() {
  const api = useApi();
  const clients = useLoader(() => api.clients(), []);
  const [to, setTo] = useState<string>('todos');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const send = async () => {
    setError(null); setOk(null);
    if (!title.trim() || !body.trim()) { setError('Título y mensaje son obligatorios.'); return; }
    try { const n = await api.notify(title.trim(), body.trim(), to === 'todos' ? null : to); setOk(`Notificación enviada a ${n} cliente${n === 1 ? '' : 's'}.`); setBody(''); }
    catch (e) { setError((e as Error).message); }
  };
  return (
    <Screen>
      <BackHeader title="Notificaciones" />
      <Title>ENVIAR AVISO</Title>
      <SectionTitle>PLANTILLAS</SectionTitle>
      <Chips<string> value={null} onChange={(i) => { const x = TEMPLATES[Number(i)]; setTitle(x.t); setBody(x.b); }} options={TEMPLATES.map((x, i) => ({ value: String(i), label: x.t }))} />
      <SectionTitle>DESTINATARIOS</SectionTitle>
      <Chips<string> value={to} onChange={setTo} options={[{ value: 'todos', label: 'Todos los activos' }, ...(clients.data ?? []).filter((c) => c.status === 'activa').map((c) => ({ value: c.id, label: c.profile?.full_name || 'Cliente' }))]} />
      <SectionTitle>MENSAJE</SectionTitle>
      <Field label="Título" value={title} onChangeText={setTitle} maxLength={120} />
      <Field label="Mensaje" value={body} onChangeText={setBody} multiline maxLength={500} />
      {ok ? <Notice tone="success">{ok}</Notice> : null}
      <ErrorBanner message={error} />
      <Button title="ENVIAR" onPress={() => Alert.alert('Enviar', '¿Enviar esta notificación?', [{ text: 'Cancelar' }, { text: 'Enviar', onPress: send }])} />
      <Body muted style={{ marginTop: 12, fontSize: 12 }}>Los clientes la verán en la app y, si tienen activadas las notificaciones push, en su teléfono.</Body>
    </Screen>
  );
}
