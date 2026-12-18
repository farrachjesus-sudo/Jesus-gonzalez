import { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, ErrorBanner, Field, Row, Screen, SectionTitle, Spacer, Title, parseDecimal } from '@farrach/shared';
import { View } from 'react-native';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

const FIELDS = [
  ['body_weight_kg', 'Peso corporal (kg)'], ['body_fat_pct', 'Grasa corporal (%)'],
  ['chest_cm', 'Pecho (cm)'], ['waist_cm', 'Cintura (cm)'], ['hip_cm', 'Cadera (cm)'],
  ['arm_cm', 'Brazo (cm)'], ['thigh_cm', 'Muslo (cm)'],
] as const;

export default function ProgresoNuevo() {
  const api = useApi();
  const [v, setV] = useState<Record<string, string>>({});
  const [test, setTest] = useState({ name: '', value: '', unit: '' });
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    const rec: Record<string, number | string | null> = {};
    for (const [k, label] of FIELDS) {
      const n = parseDecimal(v[k] ?? '');
      if (Number.isNaN(n)) { setError(`Valor no válido en ${label}.`); return; }
      rec[k] = n;
    }
    const tv = parseDecimal(test.value);
    if (Number.isNaN(tv)) { setError('Valor de la prueba no válido.'); return; }
    if (Object.values(rec).every((x) => x === null) && !test.name.trim()) { setError('Introduce al menos un dato.'); return; }
    try {
      await api.addProgress({
        ...rec, test_name: test.name.trim() || null, test_value: tv, test_unit: test.unit.trim() || null, notes: notes.trim() || null,
      } as never);
      router.back();
    } catch (e) {
      setError((e as Error).message.includes('check') ? 'Algún valor está fuera de rango.' : (e as Error).message);
    }
  };

  return (
    <Screen>
      <BackHeader title="Nuevo registro" />
      <Title>REGISTRAR PROGRESO</Title>
      <Body muted style={{ marginTop: 4 }}>Completa solo los datos que tengas.</Body>
      <SectionTitle>CUERPO</SectionTitle>
      {FIELDS.map(([k, label]) => (
        <Field key={k} label={label} keyboardType="decimal-pad" value={v[k] ?? ''} onChangeText={(t) => setV((o) => ({ ...o, [k]: t }))} />
      ))}
      <SectionTitle>PRUEBA FÍSICA</SectionTitle>
      <Field label="Prueba" placeholder="Ej.: Plancha, 1 km, Flexiones" value={test.name} onChangeText={(t) => setTest((o) => ({ ...o, name: t }))} />
      <Row gap={12}>
        <View style={{ flex: 1 }}><Field label="Resultado" keyboardType="decimal-pad" value={test.value} onChangeText={(t) => setTest((o) => ({ ...o, value: t }))} /></View>
        <View style={{ flex: 1 }}><Field label="Unidad" placeholder="s, reps, min" value={test.unit} onChangeText={(t) => setTest((o) => ({ ...o, unit: t }))} /></View>
      </Row>
      <Field label="Notas" value={notes} onChangeText={setNotes} multiline />
      <ErrorBanner message={error} />
      <Spacer h={8} />
      <Button title="GUARDAR" onPress={save} />
    </Screen>
  );
}
