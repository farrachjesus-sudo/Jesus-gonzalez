import { useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Badge, Body, Button, Caption, Card, Chips, ErrorBanner, Field, Heading, Loading, Notice, Screen, SectionTitle, Spacer, Title,
  formatCRC, formatDateTime, modalityLabel, paymentMethodLabel, registrationStatusLabel, useLoader, type PaymentMethod,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

/** Flujo: Solicitada → Pendiente de pago → Pago registrado → Confirmada (cuenta activa). */
export default function InscripcionDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const r = useLoader(() => api.registration(id), [id]);
  const [method, setMethod] = useState<PaymentMethod>('sinpe_movil');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (r.loading) return <Loading />;
  if (!r.data) return <Screen><BackHeader /><ErrorBanner message={r.error} /></Screen>;
  const x = r.data;
  const run = async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); r.reload(); } catch (e) { setError((e as Error).message); } };

  return (
    <Screen>
      <BackHeader title="Inscripción" />
      <Badge label={registrationStatusLabel[x.status]} />
      <Spacer h={8} />
      <Title>{x.full_name}</Title>
      <Body muted>{x.email} · {x.phone}</Body>
      <Spacer h={12} />
      <Card>
        <Caption>EDAD</Caption><Body>{x.age} años</Body><Spacer h={8} />
        <Caption>OBJETIVO</Caption><Body>{x.goal}</Body><Spacer h={8} />
        <Caption>EXPERIENCIA</Caption><Body>{x.experience || '—'}</Body><Spacer h={8} />
        <Caption>MODALIDAD</Caption><Body>{modalityLabel[x.modality]}</Body><Spacer h={8} />
        <Caption>CONSENTIMIENTO DE DATOS</Caption><Body>Aceptado el {formatDateTime(x.consent_at)}</Body><Spacer h={8} />
        <Caption>INSCRIPCIÓN</Caption><Heading>{formatCRC(x.fee_crc)}</Heading>
      </Card>
      {x.payment_reference ? (
        <Card>
          <Caption>PAGO DECLARADO POR EL CLIENTE (SINPE)</Caption>
          <Heading>Referencia: {x.payment_reference}</Heading>
          {x.payment_note ? <Body muted>Nota: {x.payment_note}</Body> : null}
          <Caption>Declarado el {formatDateTime(x.payment_declared_at ?? x.created_at)}</Caption>
          <Notice>Compruébalo en tu banca antes de registrar el pago. Declararlo no confirma nada.</Notice>
        </Card>
      ) : null}
      <ErrorBanner message={error} />

      {x.status === 'solicitada' ? (
        <><Spacer h={16} /><Button variant="outline" title="MARCAR PENDIENTE DE PAGO" onPress={() => run(() => api.markPendingPayment(id))} /></>
      ) : null}

      {x.status === 'solicitada' || x.status === 'pendiente_pago' ? (
        <>
          <SectionTitle>REGISTRAR PAGO DE {formatCRC(x.fee_crc)}</SectionTitle>
          <Notice>Registra el pago solo cuando lo hayas recibido y comprobado.</Notice>
          <Chips<PaymentMethod> value={method} onChange={setMethod} options={(['sinpe_movil', 'efectivo', 'transferencia', 'tarjeta', 'otro'] as const).map((m) => ({ value: m, label: paymentMethodLabel[m] }))} />
          <Spacer h={12} />
          <Field label="Referencia / comprobante" value={reference} onChangeText={setReference} placeholder="N.º de comprobante SINPE" />
          <Field label="Notas" value={notes} onChangeText={setNotes} />
          <Button title="REGISTRAR PAGO" onPress={() => Alert.alert('Confirmar pago', `¿Confirmas que has recibido ${formatCRC(x.fee_crc)} por ${paymentMethodLabel[method]}?`, [
            { text: 'Cancelar' }, { text: 'Confirmar', onPress: () => run(() => api.registerRegistrationPayment(id, method, reference.trim(), new Date(), notes.trim())) },
          ])} />
        </>
      ) : null}

      {x.status === 'pago_registrado' ? (
        <><SectionTitle>APROBAR</SectionTitle>
          <Button title="APROBAR Y ACTIVAR CUENTA" onPress={() => run(() => api.approveRegistration(id))} /></>
      ) : null}

      {x.status === 'confirmada' ? (
        <><Spacer h={16} /><Notice tone="success">Inscripción confirmada. La cuenta del cliente está activa.</Notice>
          <Button variant="outline" title="VER EXPEDIENTE" onPress={() => router.push({ pathname: '/cliente/[id]', params: { id: x.user_id } })} /></>
      ) : null}

      {x.status !== 'confirmada' && x.status !== 'rechazada' && x.status !== 'cancelada' ? (
        <>
          <SectionTitle>RECHAZAR</SectionTitle>
          <Field label="Motivo (se muestra al cliente)" value={reason} onChangeText={setReason} />
          <Button variant="danger" title="RECHAZAR SOLICITUD" onPress={() => Alert.alert('Rechazar', '¿Rechazar esta solicitud?', [
            { text: 'Cancelar' }, { text: 'Rechazar', style: 'destructive', onPress: () => run(() => api.rejectRegistration(id, reason.trim())) },
          ])} />
        </>
      ) : null}
      {x.rejection_reason ? <Notice tone="danger">{`Motivo: ${x.rejection_reason}`}</Notice> : null}
    </Screen>
  );
}
