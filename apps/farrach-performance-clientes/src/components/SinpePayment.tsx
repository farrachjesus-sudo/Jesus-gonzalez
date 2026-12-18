import { useState } from 'react';
import { View } from 'react-native';
import { Body, Button, Caption, Card, Field, Heading, Notice, Spacer, formatCRC, colors, radius, spacing } from '@farrach/shared';

type Msg = { from: 'bot' | 'me'; text: string };

/**
 * Pago por SINPE Móvil con confirmación manual.
 * El asistente solo REGISTRA la referencia que declara el cliente.
 * Nunca afirma que el pago está confirmado: eso lo hace el entrenador
 * después de comprobar el movimiento en su banca.
 */
export function SinpePayment({ number, fee, onDeclare, declared }: {
  number: string | null;
  fee: number;
  declared: { reference: string | null; at: string | null } | null;
  onDeclare: (reference: string, note: string) => Promise<void>;
}) {
  const [step, setStep] = useState<'inicio' | 'referencia' | 'hecho'>(declared?.reference ? 'hecho' : 'inicio');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!number) return null;

  const messages: Msg[] = [
    { from: 'bot', text: `Hola. Puedes pagar tu inscripción de ${formatCRC(fee)} por SINPE Móvil al ${number}.` },
    { from: 'bot', text: 'Al hacer la transferencia, escribe tu nombre completo como concepto.' },
  ];
  if (step !== 'inicio') messages.push({ from: 'me', text: 'Ya realicé el SINPE' });
  if (step === 'referencia') messages.push({ from: 'bot', text: 'Escribe el número de referencia del comprobante. Tu entrenador lo verificará en su banca.' });
  if (step === 'hecho' || declared?.reference) {
    messages.push({ from: 'me', text: `Referencia: ${declared?.reference ?? ref}` });
    messages.push({ from: 'bot', text: 'Gracias, registré tu referencia. Tu entrenador verificará el movimiento y te avisará cuando tu inscripción esté confirmada. Este mensaje no confirma tu pago.' });
  }

  const submit = async () => {
    setError(null);
    setBusy(true);
    try { await onDeclare(ref.trim(), note.trim()); setStep('hecho'); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Card>
      <Heading>PAGO POR SINPE MÓVIL</Heading>
      <Caption style={{ letterSpacing: 0.5, marginTop: 4 }}>Inscripción {formatCRC(fee)}</Caption>
      <Spacer h={12} />
      <View style={{ gap: spacing.sm }}>
        {messages.map((m, i) => (
          <View key={i} style={{
            alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '85%',
            backgroundColor: m.from === 'me' ? colors.gold : colors.cardAlt,
            borderRadius: radius.md, padding: spacing.sm,
          }}>
            <Body style={{ color: m.from === 'me' ? colors.black : colors.white, fontSize: 14 }}>{m.text}</Body>
          </View>
        ))}
      </View>
      <Spacer h={12} />
      {step === 'inicio' ? <Button title="YA REALICÉ EL SINPE" onPress={() => setStep('referencia')} /> : null}
      {step === 'referencia' ? (
        <>
          <Field label="Referencia del comprobante" value={ref} onChangeText={setRef} placeholder="Ej. 000123456" autoCapitalize="characters" />
          <Field label="Nota (opcional)" value={note} onChangeText={setNote} />
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button title="ENVIAR REFERENCIA" loading={busy} disabled={ref.trim().length < 4} onPress={submit} />
        </>
      ) : null}
      {step === 'hecho' || declared?.reference ? (
        <Notice>Pendiente de confirmación por tu entrenador.</Notice>
      ) : null}
    </Card>
  );
}
