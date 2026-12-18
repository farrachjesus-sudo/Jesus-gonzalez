import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorBanner, Field, Notice, Screen, Spacer, Title, EMAIL_RE, humanError, validatePassword } from '@farrach/shared';
import { supabase } from '@/lib/supabase';

/**
 * Recuperación de contraseña con código de un solo uso (OTP) enviado por correo.
 * Requiere que la plantilla "Reset Password" de Supabase incluya {{ .Token }} (ver README).
 */
export default function Forgot() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const send = async () => {
    setError(null);
    if (!EMAIL_RE.test(email.trim())) { setError('Correo electrónico no válido.'); return; }
    const { error: e } = await supabase!.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (e) { setError(humanError(e)); return; }
    setStep(2);
    setOk('Si el correo está registrado, recibirás un código de verificación.');
  };

  const confirm = async () => {
    setError(null);
    const pw = validatePassword(password);
    if (pw) { setError(pw); return; }
    const { error: e1 } = await supabase!.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'recovery' });
    if (e1) { setError(humanError(e1)); return; }
    const { error: e2 } = await supabase!.auth.updateUser({ password });
    if (e2) { setError(humanError(e2)); return; }
    // La sesión queda iniciada: el navegador protegido lleva a la app
    router.replace('/');
  };

  return (
    <Screen edges={[]}>
      <Title>Recuperar contraseña</Title>
      <Spacer h={12} />
      {ok ? <Notice tone="success">{ok}</Notice> : null}
      <ErrorBanner message={error} />
      {step === 1 ? (
        <>
          <Body muted>Introduce el correo de tu cuenta.</Body>
          <Spacer h={12} />
          <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Button title="ENVIAR CÓDIGO" onPress={send} />
        </>
      ) : (
        <>
          <Field label="Código recibido" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={10} />
          <Field label="Nueva contraseña" value={password} onChangeText={setPassword} secureTextEntry hint="Mínimo 8 caracteres, con letras y números." />
          <Button title="CAMBIAR CONTRASEÑA" onPress={confirm} />
          <Spacer h={12} />
          <Button title="Reenviar código" variant="ghost" onPress={send} />
        </>
      )}
    </Screen>
  );
}
