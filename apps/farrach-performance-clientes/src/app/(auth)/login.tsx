import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorBanner, Field, Spacer, Title, Wordmark, colors, useAuth } from '@farrach/shared';
import { Screen } from '@farrach/shared';

export default function Login() {
  const { signIn, denied } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) { setError('Introduce tu correo y tu contraseña.'); return; }
    try { await signIn(email, password); } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen edges={[]}>
      <Wordmark size="sm" />
      <Spacer h={32} />
      <Title>Iniciar sesión</Title>
      <Spacer h={20} />
      <ErrorBanner message={error ?? denied} />
      <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
      <Spacer h={8} />
      <Button title="ENTRAR" onPress={submit} />
      <Spacer h={16} />
      <Button title="¿Olvidaste tu contraseña?" variant="ghost" onPress={() => router.push('/forgot')} />
      <Spacer h={24} />
      <Body muted style={{ textAlign: 'center' }}>¿Aún no eres cliente?</Body>
      <Button title="SOLICITAR INSCRIPCIÓN" variant="ghost" onPress={() => router.replace('/register')} />
      <Body style={{ color: colors.textFaint, textAlign: 'center', fontSize: 12, marginTop: 24 }}>
        Tu cuenta es personal y privada.
      </Body>
    </Screen>
  );
}
