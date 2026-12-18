import { useState } from 'react';
import { Alert } from 'react-native';
import { Badge, Body, Button, Caption, Card, Empty, ErrorBanner, Field, Heading, Notice, Row, Screen, Spacer, Title, deletionStatusLabel, formatDateTime, spacing, useLoader } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Gestión de solicitudes de eliminación (Google Play / protección de datos). */
export default function Eliminaciones() {
  const api = useApi();
  const list = useLoader(() => api.deletionRequests(), []);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); list.reload(); } catch (e) { setError((e as Error).message); } };
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <BackHeader title="Eliminación de cuentas" />
      <Title>SOLICITUDES</Title>
      <Notice>Verifica la identidad del solicitante (en especial las solicitudes web) antes de eliminar. La eliminación es irreversible.</Notice>
      <ErrorBanner message={error ?? list.error} />
      {(list.data ?? []).map((r) => (
        <Card key={r.id} style={{ marginBottom: spacing.sm }} active={r.status === 'pendiente'}>
          <Row style={{ justifyContent: 'space-between' }}><Heading>{r.email}</Heading><Badge label={deletionStatusLabel[r.status]} tone={r.status === 'completada' ? 'success' : r.status === 'rechazada' ? 'danger' : 'warning'} /></Row>
          <Caption style={{ letterSpacing: 0.3, marginTop: 2 }}>{formatDateTime(r.created_at)} · desde {r.source === 'app' ? 'la app (sesión verificada)' : 'la web (verificar identidad)'}</Caption>
          {r.reason ? <Body style={{ marginTop: 6 }}>Motivo: {r.reason}</Body> : null}
          {r.admin_notes ? <Body muted style={{ marginTop: 4 }}>Notas: {r.admin_notes}</Body> : null}
          {r.status === 'pendiente' || r.status === 'en_proceso' ? (
            <>
              <Spacer h={8} />
              <Field label="Notas internas" value={notes[r.id] ?? ''} onChangeText={(v) => setNotes((o) => ({ ...o, [r.id]: v }))} />
              <Row style={{ flexWrap: 'wrap' }}>
                {r.status === 'pendiente' ? <Button small variant="outline" title="EN PROCESO" onPress={() => run(() => api.updateDeletion(r.id, 'en_proceso', notes[r.id] ?? ''))} /> : null}
                <Button small variant="danger" title="ELIMINAR CUENTA" onPress={() => Alert.alert('Eliminar definitivamente', `Se borrará la cuenta ${r.email} y todos sus datos. ¿Continuar?`, [
                  { text: 'Cancelar' }, { text: 'Eliminar', style: 'destructive', onPress: () => run(() => api.executeDeletion(r.id)) },
                ])} />
                <Button small variant="ghost" title="RECHAZAR" onPress={() => run(() => api.updateDeletion(r.id, 'rechazada', notes[r.id] ?? ''))} />
              </Row>
            </>
          ) : null}
        </Card>
      ))}
      {!list.loading && (list.data ?? []).length === 0 ? <Empty title="Sin solicitudes" /> : null}
    </Screen>
  );
}
