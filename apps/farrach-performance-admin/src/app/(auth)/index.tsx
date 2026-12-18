import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Body, Button, Caption, ErrorBanner, Field, Notice, Screen, Spacer, Wordmark, EMAIL_RE, colors, humanError, spacing, useAuth, validatePassword } from '@farrach/shared';
import { supabase } from '@/lib/supabase';

/** Acceso exclusivo del administrador. No existe registro público. */
export default function AdminLogin() {
  const { signIn, denied } = useAuth();
  const [mode, setMode] = useState<'login' | 'reset1' | 'reset2'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const login = async () => {
    setError(null);
    if (!email.trim() || !password) { setError('Introduce correo y contraseña.'); return; }
    try { await signIn(email, password); } catch (e) { setError((e as Error).message); }
  };
  const sendCode = async () => {
    setError(null);
    if (!EMAIL_RE.test(email.trim())) { setError('Correo no válido.'); return; }
    const { error: e } = await supabase!.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (e) { setError(humanError(e)); return; }
    setInfo('Si la cuenta existe, recibirás un código por correo.'); setMode('reset2');
  };
  const reset = async () => {
    setError(null);
    const v = validatePassword(password); if (v) { setError(v); return; }
    const { error: e1 } = await supabase!.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'recovery' });
    if (e1) { setError(humanError(e1)); return; }
    const { error: e2 } = await supabase!.auth.updateUser({ password });
    if (e2) setError(humanError(e2));
  };

  return (
    <Screen>
      <Spacer h={60} />
      <Wordmark size="md" />
      <View style={{ alignItems: 'center', marginTop: spacing.md }}><Badge label="ADMIN" /></View>
      <Spacer h={40} />
      <ErrorBanner message={error ?? denied} />
      {info ? <Notice tone="success">{info}</Notice> : null}
      <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      {mode === 'reset2' ? <Field label="Código recibido" value={code} onChangeText={setCode} keyboardType="number-pad" /> : null}
      {mode !== 'reset1' ? (
        <Field label={mode === 'reset2' ? 'Nueva contraseña' : 'Contraseña'} value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={mode === 'login' ? login : reset} />
      ) : null}
      {mode === 'login' ? <Button title="ACCEDER" onPress={login} /> : mode === 'reset1' ? <Button title="ENVIAR CÓDIGO" onPress={sendCode} /> : <Button title="CAMBIAR CONTRASEÑA" onPress={reset} />}
      <Spacer h={12} />
      <Button variant="ghost" title={mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver'} onPress={() => { setMode(mode === 'login' ? 'reset1' : 'login'); setError(null); setInfo(null); }} />
      <Spacer h={32} />
      <Caption style={{ textAlign: 'center', letterSpacing: 0.4 }}>Acceso restringido. Los intentos no autorizados son rechazados por el servidor.</Caption>
      <Body style={{ color: colors.textFaint, textAlign: 'center', fontSize: 11, marginTop: 8 }}>FARRACH PERFORMANCE ADMIN</Body>
    </Screen>
  );
}
