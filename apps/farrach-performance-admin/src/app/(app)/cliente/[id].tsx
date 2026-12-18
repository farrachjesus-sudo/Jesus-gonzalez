import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Badge, Body, Button, Caption, Card, Chips, Divider, ErrorBanner, Field, Heading, LineChart, ListItem, Loading, Notice,
  Row, Screen, SectionTitle, Spacer, Title, accountStatusLabel, assignmentStatusLabel, categoryLabel, formatCRC, formatDate,
  formatDateTime, formatDuration, intensityLabel, levelLabel, modalityLabel, parseDecimal, paymentConceptLabel,
  paymentMethodLabel, registrationStatusLabel, spacing, useLoader, useRealtime, useSessionUser,
  type ClientWithProfile, type IntensityLevel, type ProgressPhoto, type ProgressRecord, type TrainingLevel, type TrainingModality,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';
import { MediaImage } from '@/components/MediaImage';

type Tab = 'perfil' | 'rutinas' | 'resultados' | 'progreso' | 'pagos';

export default function ClienteDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useApi();
  const { client: db } = useSessionUser();
  const [tab, setTab] = useState<Tab>('perfil');
  const c = useLoader(() => api.client(id), [id]);
  const extra = useLoader(async () => {
    const [assignments, sessions, progress, photos, payments, regs] = await Promise.all([
      api.assignments(id), api.sessions(id), api.progress(id), api.photos(id), api.payments(id),
      api.registrations().then((r) => r.filter((x) => x.user_id === id)),
    ]);
    return { assignments, sessions, progress, photos, payments, regs };
  }, [id]);
  useRealtime(db, `cliente-${id}`, [{ table: 'workout_sessions', filter: `client_id=eq.${id}` }, { table: 'workout_assignments', filter: `client_id=eq.${id}` }], extra.reload);

  if (c.loading) return <Loading />;
  if (!c.data) return <Screen><BackHeader /><ErrorBanner message={c.error} onRetry={c.refresh} /></Screen>;
  const x = c.data;
  const e = extra.data;

  const setStatus = (status: 'activa' | 'suspendida') => Alert.alert(
    status === 'activa' ? 'Activar cuenta' : 'Suspender cuenta',
    status === 'activa' ? 'El cliente podrá acceder a sus rutinas y reservas.' : 'El cliente perderá el acceso a rutinas, reservas y mensajes hasta que lo reactives.',
    [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', style: status === 'suspendida' ? 'destructive' : 'default', onPress: async () => {
      try { await api.setClientStatus(id, status); c.reload(); } catch (err) { Alert.alert('Error', (err as Error).message); }
    } }],
  );

  return (
    <Screen refreshing={c.refreshing || extra.refreshing} onRefresh={() => { c.refresh(); extra.refresh(); }}>
      <BackHeader title="Expediente" />
      <Title>{x.profile?.full_name || 'Cliente'}</Title>
      <Body muted>{x.profile?.email}{x.profile?.phone ? ` · ${x.profile.phone}` : ''}</Body>
      <Spacer h={8} />
      <Row style={{ flexWrap: 'wrap' }}>
        <Badge label={accountStatusLabel[x.status]} tone={x.status === 'activa' ? 'success' : x.status === 'suspendida' ? 'danger' : 'warning'} />
        <Badge label={modalityLabel[x.modality]} tone="muted" />
        <Badge label={`Máx. ${intensityLabel[x.max_intensity]}`} tone="muted" />
      </Row>
      <Spacer h={12} />
      <Row style={{ flexWrap: 'wrap' }}>
        {x.status === 'activa'
          ? <Button small variant="danger" title="SUSPENDER" onPress={() => setStatus('suspendida')} />
          : <Button small title="ACTIVAR" onPress={() => setStatus('activa')} />}
        <Button small variant="outline" title="MENSAJE" onPress={() => router.push({ pathname: '/chat/[clientId]', params: { clientId: id } })} />
        <Button small variant="outline" title="ASIGNAR RUTINA" onPress={() => router.push({ pathname: '/rutinas', params: { asignarA: id } })} />
        <Button small variant="outline" title="PAGO" onPress={() => router.push({ pathname: '/pago-nuevo', params: { clientId: id } })} />
      </Row>
      <ErrorBanner message={extra.error} onRetry={extra.refresh} />
      <Spacer h={16} />
      <Chips<Tab> value={tab} onChange={setTab} options={[
        { value: 'perfil', label: 'Perfil' }, { value: 'rutinas', label: 'Rutinas' }, { value: 'resultados', label: 'Resultados' },
        { value: 'progreso', label: 'Progreso' }, { value: 'pagos', label: 'Pagos' },
      ]} />
      <Spacer h={8} />

      {tab === 'perfil' ? <ProfileEditor clientId={id} data={x} onSaved={c.reload} /> : null}

      {tab === 'rutinas' && e ? (
        <>
          <SectionTitle>RUTINAS ASIGNADAS</SectionTitle>
          {e.assignments.map((a) => (
            <Card key={a.id} style={{ marginBottom: spacing.sm }} active={a.status === 'activa'}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Heading>{a.template?.name}</Heading>
                  <Caption style={{ letterSpacing: 0.3, marginTop: 2 }}>
                    {a.template ? categoryLabel[a.template.category] : ''} · {assignmentStatusLabel[a.status]}{a.scheduled_date ? ' · ' + formatDate(a.scheduled_date + 'T12:00:00') : ''}
                  </Caption>
                </View>
              </Row>
              <Row style={{ marginTop: 8 }}>
                <Button small variant="ghost" title="EDITAR RUTINA" onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: a.template_id } })} />
                {a.status === 'activa'
                  ? <Button small variant="ghost" title="ARCHIVAR" onPress={async () => { await api.setAssignmentStatus(a.id, 'archivada'); extra.reload(); }} />
                  : <Button small variant="ghost" title="REACTIVAR" onPress={async () => { await api.setAssignmentStatus(a.id, 'activa'); extra.reload(); }} />}
              </Row>
            </Card>
          ))}
          {e.assignments.length === 0 ? <Body muted>Sin rutinas asignadas.</Body> : null}
        </>
      ) : null}

      {tab === 'resultados' && e ? (
        <>
          <SectionTitle>ENTRENAMIENTOS ({e.sessions.filter((s) => s.status === 'completada').length} completados)</SectionTitle>
          {e.sessions.map((s) => (
            <Card key={s.id} style={{ marginBottom: spacing.sm }}>
              <Heading>{s.template?.name ?? 'Entrenamiento'}</Heading>
              <Caption style={{ letterSpacing: 0.3, marginTop: 2 }}>
                {formatDateTime(s.started_at)} · {s.status === 'completada' ? 'Completado' : s.status === 'abandonada' ? 'No completado' : 'En curso'} · {intensityLabel[s.intensity]}
                {s.total_seconds ? ' · ' + formatDuration(s.total_seconds) : ''}{s.cycles_completed != null ? ` · ${s.cycles_completed} ciclos` : ''}{s.rpe ? ` · RPE ${s.rpe}` : ''}
              </Caption>
              {s.results.map((r) => <Body key={r.id} style={{ fontSize: 13, marginTop: 4 }}>• {r.exercise?.name}: {r.reps ?? '—'} reps{r.weight_kg != null ? ` · ${r.weight_kg} kg` : ''}</Body>)}
              {s.notes ? <Notice>{s.notes}</Notice> : null}
            </Card>
          ))}
          {e.sessions.length === 0 ? <Body muted>El cliente aún no ha registrado entrenamientos.</Body> : null}
        </>
      ) : null}

      {tab === 'progreso' && e ? <ProgressTab clientId={id} records={e.progress} photos={e.photos} onChange={extra.reload} /> : null}

      {tab === 'pagos' && e ? (
        <>
          <SectionTitle>INSCRIPCIÓN</SectionTitle>
          {e.regs.map((r) => (
            <ListItem key={r.id} title={registrationStatusLabel[r.status]} subtitle={`${formatCRC(r.fee_crc)} · ${formatDate(r.created_at)}`}
              onPress={() => router.push({ pathname: '/inscripcion/[id]', params: { id: r.id } })} />
          ))}
          {e.regs.length === 0 ? <Body muted>Sin solicitud de inscripción (cliente creado directamente).</Body> : null}
          <SectionTitle>HISTORIAL DE PAGOS</SectionTitle>
          {e.payments.map((p) => (
            <ListItem key={p.id} title={`${formatCRC(p.amount_crc)} · ${paymentConceptLabel[p.concept]}`}
              subtitle={`${formatDate(p.paid_at)} · ${paymentMethodLabel[p.method]}${p.reference ? ' · ' + p.reference : ''}${p.status === 'anulado' ? ' · ANULADO' : ''}`} />
          ))}
          {e.payments.length === 0 ? <Body muted>Sin pagos registrados.</Body> : null}
        </>
      ) : null}
    </Screen>
  );
}

function ProfileEditor({ clientId, data, onSaved }: { clientId: string; data: ClientWithProfile; onSaved: () => void }) {
  const api = useApi();
  const [name, setName] = useState(data.profile?.full_name ?? '');
  const [phone, setPhone] = useState(data.profile?.phone ?? '');
  const [age, setAge] = useState(data.age ? String(data.age) : '');
  const [goal, setGoal] = useState(data.goal ?? '');
  const [experience, setExperience] = useState(data.experience ?? '');
  const [medical, setMedical] = useState(data.medical_notes ?? '');
  const [notes, setNotes] = useState(data.trainer_notes ?? '');
  const [level, setLevel] = useState<TrainingLevel>(data.level);
  const [maxI, setMaxI] = useState<IntensityLevel>(data.max_intensity);
  const [modality, setModality] = useState<TrainingModality>(data.modality);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setMsg(null); }, [name, phone, goal, notes, level, maxI, modality]);

  const save = async () => {
    setError(null);
    const a = age ? Number(age) : null;
    if (a !== null && (!Number.isInteger(a) || a < 12 || a > 100)) { setError('Edad entre 12 y 100.'); return; }
    try {
      await api.updateClientProfile(clientId, name.trim(), phone.trim() || null);
      await api.updateClient(clientId, { age: a, goal: goal || null, experience: experience || null, medical_notes: medical || null, trainer_notes: notes || null, level, max_intensity: maxI, modality });
      setMsg('Cambios guardados.'); onSaved();
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <>
      <SectionTitle>DATOS</SectionTitle>
      <Field label="Nombre completo" value={name} onChangeText={setName} />
      <Field label="Teléfono" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Edad" value={age} onChangeText={setAge} keyboardType="number-pad" />
      <Field label="Objetivo" value={goal} onChangeText={setGoal} multiline />
      <Field label="Experiencia" value={experience} onChangeText={setExperience} multiline />
      <SectionTitle>PLANIFICACIÓN</SectionTitle>
      <Caption style={{ marginBottom: 8 }}>NIVEL</Caption>
      <Chips value={level} onChange={setLevel} options={(['inicial', 'intermedio', 'avanzado'] as const).map((v) => ({ value: v, label: levelLabel[v] }))} />
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>INTENSIDAD MÁXIMA AUTORIZADA</Caption>
      <Chips value={maxI} onChange={setMaxI} options={(['suave', 'fuerte', 'extremo'] as const).map((v) => ({ value: v, label: intensityLabel[v] }))} />
      <Caption style={{ marginTop: 6, letterSpacing: 0.3 }}>EXTREMO solo debe autorizarse con supervisión y buena condición física.</Caption>
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>MODALIDAD</Caption>
      <Chips value={modality} onChange={setModality} options={(['individual', 'grupal', 'mixta'] as const).map((v) => ({ value: v, label: modalityLabel[v] }))} />
      <SectionTitle>NOTAS PRIVADAS</SectionTitle>
      <Field label="Salud y lesiones (confidencial)" value={medical} onChangeText={setMedical} multiline hint="Visible solo para ti y para el propio cliente." />
      <Field label="Notas del entrenador" value={notes} onChangeText={setNotes} multiline />
      {msg ? <Notice tone="success">{msg}</Notice> : null}
      <ErrorBanner message={error} />
      <Button title="GUARDAR CAMBIOS" onPress={save} />
    </>
  );
}

function ProgressTab({ clientId, records, photos, onChange }: {
  clientId: string; records: ProgressRecord[]; photos: ProgressPhoto[]; onChange: () => void;
}) {
  const api = useApi();
  const [w, setW] = useState('');
  const [test, setTest] = useState('');
  const [val, setVal] = useState('');
  const [unit, setUnit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const weights = records.filter((r) => r.body_weight_kg != null).slice(0, 12).reverse().map((r) => ({ label: formatDate(r.recorded_on + 'T12:00:00', { year: undefined }), value: Number(r.body_weight_kg) }));
  const add = async () => {
    setError(null);
    const wv = parseDecimal(w), tv = parseDecimal(val);
    if (Number.isNaN(wv) || Number.isNaN(tv)) { setError('Valores no válidos.'); return; }
    if (wv === null && !test.trim()) { setError('Introduce el peso o una prueba física.'); return; }
    try { await api.addProgress(clientId, { body_weight_kg: wv, test_name: test.trim() || null, test_value: tv, test_unit: unit.trim() || null }); setW(''); setTest(''); setVal(''); setUnit(''); onChange(); }
    catch (e) { setError((e as Error).message); }
  };
  return (
    <>
      <SectionTitle>PESO CORPORAL</SectionTitle>
      <Card>{weights.length ? <LineChart points={weights} unit=" kg" /> : <Body muted>Sin registros de peso.</Body>}</Card>
      <SectionTitle>REGISTRAR PRUEBA / MEDIDA</SectionTitle>
      <Field label="Peso (kg)" value={w} onChangeText={setW} keyboardType="decimal-pad" />
      <Field label="Prueba física" value={test} onChangeText={setTest} placeholder="Ej.: Test de Cooper" />
      <Row gap={12}>
        <View style={{ flex: 1 }}><Field label="Resultado" value={val} onChangeText={setVal} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Unidad" value={unit} onChangeText={setUnit} /></View>
      </Row>
      <ErrorBanner message={error} />
      <Button small title="AÑADIR REGISTRO" onPress={add} />
      <SectionTitle>HISTORIAL</SectionTitle>
      {records.map((r) => (
        <Body key={r.id} style={{ marginBottom: 6, fontSize: 13 }}>
          {formatDate(r.recorded_on + 'T12:00:00')} · {[r.body_weight_kg != null ? `${r.body_weight_kg} kg` : null, r.body_fat_pct != null ? `${r.body_fat_pct}%` : null,
            r.waist_cm != null ? `cintura ${r.waist_cm}` : null, r.test_name ? `${r.test_name}: ${r.test_value ?? ''} ${r.test_unit ?? ''}` : null].filter(Boolean).join(' · ')}
        </Body>
      ))}
      <Divider />
      <SectionTitle>FOTOS DE PROGRESO</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {photos.map((p) => (
          <View key={p.id} style={{ width: '31%' }}>
            <MediaImage bucket="progress-photos" path={p.storage_path} icon="camera" style={{ aspectRatio: 3 / 4, borderRadius: 8 }} />
            <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>{formatDate(p.taken_on + 'T12:00:00')}</Caption>
          </View>
        ))}
      </View>
      {photos.length === 0 ? <Body muted>El cliente no ha subido fotos.</Body> : null}
    </>
  );
}
