import { useState } from 'react';
import { router } from 'expo-router';
import { Button, Caption, Checkbox, Chips, Body, ErrorBanner, Field, Screen, Spacer, Title, modalityLabel, useSessionUser, type TrainingModality } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';
import { BackHeader } from '@/components/Header';

export default function NuevaSolicitud() {
  const api = useApi();
  const { profile } = useSessionUser();
  const { reload } = useClient();
  const [f, setF] = useState({ fullName: profile?.full_name ?? '', phone: profile?.phone ?? '', age: '', goal: '', experience: '' });
  const [modality, setModality] = useState<TrainingModality>('individual');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));

  const submit = async () => {
    setError(null);
    const age = Number(f.age);
    if (f.fullName.trim().length < 3 || f.phone.replace(/\D/g, '').length < 8 || !Number.isInteger(age) || age < 12 || age > 100 || f.goal.trim().length < 2) {
      setError('Completa nombre, teléfono, edad (12-100) y objetivo.'); return;
    }
    if (!consent) { setError('Debes aceptar el tratamiento de tus datos personales.'); return; }
    try {
      await api.resubmitRegistration({ fullName: f.fullName.trim(), phone: f.phone.trim(), age, goal: f.goal.trim(), experience: f.experience.trim(), modality });
      reload();
      router.back();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Nueva solicitud" />
      <Title>NUEVA SOLICITUD</Title>
      <Spacer h={12} />
      <Field label="Nombre completo" value={f.fullName} onChangeText={set('fullName')} />
      <Field label="Teléfono" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Edad" value={f.age} onChangeText={set('age')} keyboardType="number-pad" maxLength={3} />
      <Field label="Objetivo deportivo" value={f.goal} onChangeText={set('goal')} multiline />
      <Field label="Experiencia previa" value={f.experience} onChangeText={set('experience')} multiline />
      <Caption style={{ marginBottom: 8 }}>MODALIDAD</Caption>
      <Chips value={modality} onChange={setModality} options={(['individual', 'grupal', 'mixta'] as const).map((v) => ({ value: v, label: modalityLabel[v] }))} />
      <Spacer h={16} />
      <Checkbox checked={consent} onChange={setConsent}><Body style={{ fontSize: 13 }}>Acepto el tratamiento de mis datos personales para gestionar mi inscripción y mis entrenamientos.</Body></Checkbox>
      <Spacer h={16} />
      <ErrorBanner message={error} />
      <Button title="ENVIAR SOLICITUD" onPress={submit} />
    </Screen>
  );
}
