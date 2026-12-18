import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Body, Button, Caption, Chips, ErrorBanner, Field, Loading, Notice, Screen, SectionTitle, Title, formatCRC, paymentConceptLabel, paymentMethodLabel, useLoader, type PaymentConcept, type PaymentMethod } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

type Concept = Exclude<PaymentConcept, 'inscripcion'> | 'inscripcion';

/** Registro manual de pagos presenciales (sesiones, paquetes, inscripción directa). */
export default function PagoNuevo() {
  const { clientId } = useLocalSearchParams<{ clientId?: string }>();
  const api = useApi();
  const data = useLoader(async () => ({ clients: await api.clients(), prices: await api.prices(), settings: await api.settings() }), []);
  const [client, setClient] = useState<string | null>(clientId || null);
  const [concept, setConcept] = useState<Concept>('sesion');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('sinpe_movil');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (data.loading) return <Loading />;

  const save = async () => {
    setError(null);
    const v = Number(amount.replace(/[.\s₡]/g, ''));
    if (!client) { setError('Selecciona un cliente.'); return; }
    if (!Number.isInteger(v) || v <= 0) { setError('Importe no válido (colones, sin decimales).'); return; }
    try {
      await api.addPayment({ client_id: client, concept: concept as Exclude<PaymentConcept, 'inscripcion'>, amount_crc: v, method, reference: reference.trim(), notes: notes.trim(), paid_at: new Date() });
      router.back();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title="Registrar pago" />
      <Title>NUEVO PAGO</Title>
      <Notice>Registra únicamente pagos recibidos y comprobados. La app no procesa cobros.</Notice>
      <SectionTitle>CLIENTE</SectionTitle>
      <Chips<string> value={client} onChange={setClient} options={(data.data?.clients ?? []).map((c) => ({ value: c.id, label: c.profile?.full_name || c.profile?.email || 'Cliente' }))} />
      <SectionTitle>CONCEPTO</SectionTitle>
      <Chips<Concept> value={concept} onChange={(c) => { setConcept(c); if (c === 'inscripcion') setAmount(String(data.data?.settings.registration_fee_crc ?? 2000)); }}
        options={(['sesion', 'paquete', 'inscripcion', 'otro'] as const).map((c) => ({ value: c, label: paymentConceptLabel[c] }))} />
      {concept === 'inscripcion' ? <Caption style={{ marginTop: 6, letterSpacing: 0.3 }}>Solo para clientes creados directamente. Las solicitudes se pagan desde Inscripciones.</Caption> : null}
      {(data.data?.prices ?? []).filter((p) => p.is_active).length ? (
        <>
          <SectionTitle>TARIFAS</SectionTitle>
          <Chips<string> value={null} onChange={(id) => { const p = data.data!.prices.find((x) => x.id === id); if (p) setAmount(String(p.amount_crc)); }}
            options={data.data!.prices.filter((p) => p.is_active).map((p) => ({ value: p.id, label: `${p.name} · ${formatCRC(p.amount_crc)}` }))} />
        </>
      ) : null}
      <SectionTitle>IMPORTE</SectionTitle>
      <Field label="Importe (₡)" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
      <Chips<PaymentMethod> value={method} onChange={setMethod} options={(['sinpe_movil', 'efectivo', 'transferencia', 'tarjeta', 'otro'] as const).map((m) => ({ value: m, label: paymentMethodLabel[m] }))} />
      <Field label="Referencia" value={reference} onChangeText={setReference} style={{ marginTop: 12 }} />
      <Field label="Notas" value={notes} onChangeText={setNotes} />
      <ErrorBanner message={error} />
      <Button title="REGISTRAR PAGO" onPress={save} />
      <Body muted style={{ textAlign: 'center', marginTop: 8, fontSize: 12 }}>Moneda: colones costarricenses (CRC)</Body>
    </Screen>
  );
}
