import { useState } from 'react';
import { router } from 'expo-router';
import { Badge, Button, Chips, ErrorBanner, Field, ListItem, Row, Screen, Spacer, Title, levelLabel, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function Ejercicios() {
  const api = useApi();
  const data = useLoader(async () => ({ cats: await api.categories(), list: await api.exercises() }), []);
  const [cat, setCat] = useState<string>('todas');
  const [q, setQ] = useState('');
  const rows = (data.data?.list ?? []).filter((e) => (cat === 'todas' || e.category_id === cat) && (!q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <BackHeader title="Ejercicios" />
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>BIBLIOTECA</Title>
        <Button small title="+ NUEVO" onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: 'nuevo' } })} />
      </Row>
      <Spacer h={12} />
      <Field label="Buscar" value={q} onChangeText={setQ} />
      <Chips<string> value={cat} onChange={setCat} options={[{ value: 'todas', label: 'Todas' }, ...(data.data?.cats ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
      <Spacer h={12} />
      <ErrorBanner message={data.error} onRetry={data.refresh} />
      {rows.map((e) => (
        <ListItem key={e.id} title={e.name} subtitle={`${levelLabel[e.level]}${e.video_path ? ' · Vídeo' : ''}${e.image_path ? ' · Foto' : ''}`}
          right={!e.is_published ? <Badge label="Oculto" tone="muted" /> : undefined}
          onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: e.id } })} />
      ))}
    </Screen>
  );
}
