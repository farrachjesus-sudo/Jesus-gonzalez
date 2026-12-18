import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, Caption, Checkbox, Chips, ErrorBanner, Field, Notice, Screen, Spacer, Title, EMAIL_RE, modalityLabel, type TrainingModality } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Alta de cliente por el entrenador: se envía una invitación por correo para que cree su contraseña. */
export default function ClienteNuevo() {
  const api = useApi();
  const [f, setF] = useState({ email: '', fullName: '', phone: '', age: '', goal: '' });
  const [modality, setModality] = useState<TrainingModality>('individual');
  const [activate, setActivate] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));

  const save = async () => {
    setError(null);
    if (!EMAIL_RE.test(f.email.trim()) || f.fullName.trim().length < 3) { setError('Correo y nombre completo son obligatorios.'); return; }
    const age = f.age ? Number(f.age) : null;
    if (age !== null && (!Number.isInteger(age) || age < 12 || age > 100)) { setError('Edad entre 12 y 100.'); return; }
    try {
      const r = await api.createClient({ email: f.email.trim().toLowerCase(), fullName: f.fullName.trim(), phone: f.phone.trim(), age, goal: f.goal.trim(), modality, activate });
      router.replace({ pathname: '/cliente/[id]', params: { id: r.user_id } });
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Nuevo cliente" />
      <Title>CREAR CLIENTE</Title>
      <Body muted style={{ marginTop: 4 }}>El cliente recibirá un correo de invitación para establecer su contraseña.</Body>
      <Spacer h={16} />
      <Field label="Correo electrónico" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Nombre completo" value={f.fullName} onChangeText={set('fullName')} />
      <Field label="Teléfono" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Edad" value={f.age} onChangeText={set('age')} keyboardType="number-pad" />
      <Field label="Objetivo" value={f.goal} onChangeText={set('goal')} multiline />
      <Caption style={{ marginBottom: 8 }}>MODALIDAD</Caption>
      <Chips value={modality} onChange={setModality} options={(['individual', 'grupal', 'mixta'] as const).map((v) => ({ value: v, label: modalityLabel[v] }))} />
      <Spacer h={16} />
      <Checkbox checked={activate} onChange={setActivate}><Body>Activar la cuenta inmediatamente</Body></Checkbox>
      <Notice>Si activas la cuenta sin pasar por la inscripción, registra el pago de ₡2.000 desde Pagos para mantener el historial.</Notice>
      <ErrorBanner message={error} />
      <Button title="CREAR E INVITAR" onPress={save} />
    </Screen>
  );
}
