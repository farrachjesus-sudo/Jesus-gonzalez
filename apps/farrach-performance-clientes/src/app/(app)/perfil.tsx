import { useState } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import {
  Badge, Body, Button, Caption, Card, ErrorBanner, Field, Heading, ListItem, Notice, Screen, SectionTitle, Spacer,
  accountStatusLabel, brand, intensityLabel, levelLabel, modalityLabel, useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';
import { BackHeader } from '@/components/Header';

export default function Perfil() {
  const api = useApi();
  const { profile, user, signOut, reloadProfile } = useSessionUser();
  const { client, settings } = useClient();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const extra = Constants.expoConfig?.extra as { privacyPolicyUrl?: string } | undefined;
  const privacy = settings?.privacy_policy_url ?? extra?.privacyPolicyUrl;

  const save = async () => {
    setError(null); setMsg(null);
    if (name.trim().length < 3) { setError('Escribe tu nombre completo.'); return; }
    try { await api.updateProfile(name, phone); await reloadProfile(); setMsg('Perfil actualizado.'); } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Mi perfil" />
      <Card>
        <Heading>{profile?.full_name || 'Mi cuenta'}</Heading>
        <Body muted>{user.email}</Body>
        {client ? (
          <>
            <Spacer h={10} />
            <Badge label={`Cuenta ${accountStatusLabel[client.status]}`} tone={client.status === 'activa' ? 'success' : 'warning'} />
            <Spacer h={10} />
            <Caption style={{ letterSpacing: 0.4 }}>
              {modalityLabel[client.modality]} · Nivel {levelLabel[client.level]} · Intensidad máx. {intensityLabel[client.max_intensity]}
            </Caption>
            {client.goal ? <Body style={{ marginTop: 6 }}>Objetivo: {client.goal}</Body> : null}
          </>
        ) : null}
      </Card>
      <SectionTitle>DATOS PERSONALES</SectionTitle>
      {msg ? <Notice tone="success">{msg}</Notice> : null}
      <ErrorBanner message={error} />
      <Field label="Nombre completo" value={name} onChangeText={setName} />
      <Field label="Teléfono" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Button title="GUARDAR" variant="outline" onPress={save} />

      <SectionTitle>AJUSTES</SectionTitle>
      {client?.status === 'activa' ? <ListItem title="Música y sonidos" subtitle="Pistas, volumen y avisos del cronómetro" onPress={() => router.push('/musica')} /> : null}
      {privacy ? <ListItem title="Política de privacidad" onPress={() => Linking.openURL(privacy)} /> : null}
      <ListItem title="Eliminar mi cuenta" subtitle="Solicita la eliminación de tu cuenta y tus datos" onPress={() => router.push('/eliminar-cuenta')} />
      <Spacer h={24} />
      <Button title="CERRAR SESIÓN" variant="ghost" onPress={signOut} />
      <Spacer h={24} />
      <Caption style={{ textAlign: 'center' }}>{brand.pillars}</Caption>
      <Caption style={{ textAlign: 'center', marginTop: 4, letterSpacing: 0.3 }}>Versión {Constants.expoConfig?.version}</Caption>
    </Screen>
  );
}
