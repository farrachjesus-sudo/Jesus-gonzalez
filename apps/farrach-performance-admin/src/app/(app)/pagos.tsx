import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Caption, Card, Chips, ErrorBanner, Heading, Row, Screen, Spacer, StatTile, Title, formatCRC, formatDate, paymentConceptLabel, paymentMethodLabel, spacing, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function Pagos() {
  const api = useApi();
  const list = useLoader(() => api.payments(), []);
  const [f, setF] = useState<'todos' | 'mes'>('mes');
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const rows = (list.data ?? []).filter((p) => f === 'todos' || new Date(p.paid_at) >= monthStart);
  const valid = rows.filter((p) => p.status === 'registrado');
  const voidIt = (id: string) => Alert.prompt
    ? Alert.prompt('Anular pago', 'Motivo de la anulación', async (reason) => { if (reason) { await api.voidPayment(id, reason); list.reload(); } })
    : Alert.alert('Anular pago', 'El pago quedará como ANULADO en el historial (no se borra).', [
      { text: 'Cancelar' }, { text: 'Anular', style: 'destructive', onPress: async () => { try { await api.voidPayment(id, 'Anulado por el administrador'); list.reload(); } catch (e) { Alert.alert('Error', (e as Error).message); } } },
    ]);
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <BackHeader title="Pagos" />
      <Row style={{ justifyContent: 'space-between' }}>
        <Title>PAGOS</Title>
        <Button small title="+ REGISTRAR" onPress={() => router.push('/pago-nuevo')} />
      </Row>
      <Spacer h={12} />
      <Chips value={f} onChange={setF} options={[{ value: 'mes', label: 'Este mes' }, { value: 'todos', label: 'Todos' }]} />
      <Spacer h={12} />
      <Row gap={spacing.sm}>
        <StatTile label="Total" value={formatCRC(valid.reduce((s, p) => s + p.amount_crc, 0))} highlight />
        <StatTile label="Inscripciones" value={valid.filter((p) => p.concept === 'inscripcion').length} />
      </Row>
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      <Spacer h={12} />
      {rows.map((p) => (
        <Card key={p.id} style={{ marginBottom: spacing.sm, opacity: p.status === 'anulado' ? 0.5 : 1 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Heading>{formatCRC(p.amount_crc)} · {paymentConceptLabel[p.concept]}</Heading>
              <Caption style={{ letterSpacing: 0.3, marginTop: 2 }}>{p.profile?.full_name ?? "Cuenta eliminada"} · {formatDate(p.paid_at)} · {paymentMethodLabel[p.method]}{p.reference ? ' · ' + p.reference : ''}{p.status === 'anulado' ? ' · ANULADO' : ''}</Caption>
            </View>
            {p.status === 'registrado' ? <Button small variant="ghost" title="ANULAR" onPress={() => voidIt(p.id)} /> : null}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
