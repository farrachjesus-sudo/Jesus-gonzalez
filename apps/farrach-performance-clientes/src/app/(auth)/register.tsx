import { useState } from 'react';
import { Linking, Text } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import {
  Body, Button, Caption, Checkbox, Chips, ErrorBanner, Field, Notice, Screen, SectionTitle, Spacer, Title,
  colors, formatCRC, humanError, modalityLabel, useLoader, validateRegistration,
  type FieldErrors, type RegistrationForm,
} from '@farrach/shared';
import { supabase } from '@/lib/supabase';

const EMPTY: RegistrationForm = {
  fullName: '', email: '', phone: '', password: '', age: '', goal: '', experience: '', modality: 'individual', consent: false,
};

export default function Register() {
  const [f, setF] = useState<RegistrationForm>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<RegistrationForm>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'session' | 'confirm' | null>(null);
  const fee = useLoader(async () => {
    const { data } = await supabase!.from('business_settings').select('registration_fee_crc').eq('id', 1).maybeSingle();
    return (data?.registration_fee_crc as number | undefined) ?? 2000;
  });
  const privacyUrl = (Constants.expoConfig?.extra as { privacyPolicyUrl?: string } | undefined)?.privacyPolicyUrl;
  const set = <K extends keyof RegistrationForm>(k: K) => (v: RegistrationForm[K]) => setF((o) => ({ ...o, [k]: v }));

  const submit = async () => {
    setError(null);
    const e = validateRegistration(f);
    setErrors(e);
    if (Object.keys(e).length) { setError('Revisa los campos marcados.'); return; }
    // Los datos de inscripción viajan como metadatos y la base de datos crea
    // la solicitud de forma segura (estado inicial "solicitada").
    const { data, error: err } = await supabase!.auth.signUp({
      email: f.email.trim().toLowerCase(),
      password: f.password,
      options: {
        data: {
          app: 'clientes', full_name: f.fullName.trim(), phone: f.phone.trim(), age: Number(f.age),
          goal: f.goal.trim(), experience: f.experience.trim(), modality: f.modality, consent_data: true,
        },
      },
    });
    if (err) { setError(humanError(err)); return; }
    // Si la confirmación de correo está activa no hay sesión todavía
    setDone(data.session ? 'session' : 'confirm');
  };

  if (done === 'confirm') {
    return (
      <Screen edges={[]}>
        <Title>Solicitud recibida</Title>
        <Spacer h={12} />
        <Body>Hemos enviado un correo a {f.email.trim()} para confirmar tu dirección. Después podrás iniciar sesión y consultar el estado de tu inscripción.</Body>
        <Spacer h={16} />
        <Notice>{`Inscripción: ${formatCRC(fee.data ?? 2000)}. Tu entrenador confirmará el pago y activará tu cuenta.`}</Notice>
        <Spacer h={24} />
        <Button title="IR A INICIAR SESIÓN" onPress={() => router.replace('/login')} />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Title>Solicitar inscripción</Title>
      <Spacer h={8} />
      <Body muted>Completa tus datos. Tu entrenador revisará la solicitud y confirmará el pago de la inscripción.</Body>
      <Notice>{`INSCRIPCIÓN ÚNICA: ${formatCRC(fee.data ?? 2000)} · no es una mensualidad`}</Notice>

      <SectionTitle>TUS DATOS</SectionTitle>
      <Field label="Nombre completo" value={f.fullName} onChangeText={set('fullName')} error={errors.fullName} autoComplete="name" />
      <Field label="Correo electrónico" value={f.email} onChangeText={set('email')} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Teléfono" value={f.phone} onChangeText={set('phone')} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" placeholder="8888-8888" />
      <Field label="Edad" value={f.age} onChangeText={set('age')} error={errors.age} keyboardType="number-pad" maxLength={3} />
      <Field label="Contraseña" value={f.password} onChangeText={set('password')} error={errors.password} secureTextEntry autoComplete="new-password" hint="Mínimo 8 caracteres, con letras y números." />

      <SectionTitle>TU ENTRENAMIENTO</SectionTitle>
      <Field label="Objetivo deportivo" value={f.goal} onChangeText={set('goal')} error={errors.goal} multiline placeholder="Ej.: mejorar mi condición física y aprender boxeo" />
      <Field label="Experiencia previa" value={f.experience} onChangeText={set('experience')} error={errors.experience} multiline placeholder="Deportes, lesiones relevantes, nivel actual…" />
      <Caption style={{ marginBottom: 8 }}>MODALIDAD</Caption>
      <Chips
        value={f.modality}
        onChange={set('modality')}
        options={(['individual', 'grupal', 'mixta'] as const).map((v) => ({ value: v, label: modalityLabel[v] }))}
      />
      <Spacer h={24} />
      <Checkbox checked={f.consent} onChange={set('consent')}>
        <Body style={{ fontSize: 13 }}>
          Acepto el tratamiento de mis datos personales para gestionar mi inscripción y mis entrenamientos, según la{' '}
          <Text style={{ color: colors.gold, textDecorationLine: 'underline' }} onPress={() => privacyUrl && Linking.openURL(privacyUrl)}>
            política de privacidad
          </Text>.
        </Body>
      </Checkbox>
      {errors.consent ? <Caption style={{ color: colors.danger, marginTop: 6 }}>{errors.consent}</Caption> : null}
      <Spacer h={20} />
      <ErrorBanner message={error} />
      <Button title="ENVIAR SOLICITUD" onPress={submit} />
      <Spacer h={12} />
      <Caption style={{ textAlign: 'center', letterSpacing: 0.5 }}>
        El pago se registra de forma presencial o por SINPE Móvil con tu entrenador. La app no cobra pagos.
      </Caption>
    </Screen>
  );
}
