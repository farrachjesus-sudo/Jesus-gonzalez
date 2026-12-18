import { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  Body, Button, Caption, Card, Checkbox, Chips, ErrorBanner, Field, Heading, Icon, Loading, Row, Screen, SectionTitle,
  Spacer, Title, categoryLabel, colors, formatDuration, levelLabel, parseDecimal, planDurationS, spacing, useLoader,
  type Exercise, type TrainingLevel, type WorkoutCategory, type WorkoutTemplate,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import type { TemplateDraftExercise } from '@/lib/api';
import { BackHeader } from '@/components/Header';
import { MediaImage } from '@/components/MediaImage';

const num = (s: string) => (s.trim() === '' ? null : Number(s));
const str = (n: number | null | undefined) => (n == null ? '' : String(n));

/** Constructor profesional de rutinas. */
export default function RutinaEditor() {
  const { id, clientId } = useLocalSearchParams<{ id: string; clientId?: string }>();
  const isNew = id === 'nueva';
  const api = useApi();
  const loaded = useLoader(async () => {
    const [tpl, exercises, clients] = await Promise.all([
      isNew ? Promise.resolve(null) : api.template(id), api.exercises(), api.clients(),
    ]);
    return { tpl, exercises, clients };
  }, [id]);

  const [t, setT] = useState<Partial<WorkoutTemplate>>({ category: 'boxeo', level: 'inicial', work_s: 60, rest_s: 30, cycles: 3, prep_s: 10, allow_skip: false, client_id: clientId || null });
  const [items, setItems] = useState<TemplateDraftExercise[]>([]);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  useEffect(() => {
    const tpl = loaded.data?.tpl;
    if (!tpl) return;
    setT(tpl);
    setItems(tpl.exercises.map((x) => ({ ...x, key: x.id })));
  }, [loaded.data?.tpl]);

  const plan = useMemo(() => ({
    prepS: t.prep_s ?? 10, workS: t.work_s ?? 60, restS: t.rest_s ?? 30, cycles: t.cycles ?? 3,
    exercises: items.map((x) => ({ name: x.exercise.name, workS: x.duration_s, restS: x.rest_s })),
  }), [t, items]);

  if (loaded.loading) return <Loading />;
  const set = <K extends keyof WorkoutTemplate>(k: K, v: WorkoutTemplate[K] | null) => setT((o) => ({ ...o, [k]: v }));
  const setItem = (key: string, patch: Partial<TemplateDraftExercise>) => setItems((o) => o.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => setItems((o) => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });

  const addExercise = (e: Exercise) => {
    setItems((o) => [...o, {
      key: `${e.id}-${Date.now()}`, exercise_id: e.id, exercise: e, sets: e.default_sets, reps: e.default_reps,
      weight_kg: e.default_weight_kg, duration_s: e.default_duration_s, rest_s: e.default_rest_s, instructions: null, video_path: null,
    }]);
    setPicker(false);
  };

  const pickMedia = async (kind: 'cover' | string) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: kind === 'cover' ? ['images'] : ['videos'], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setUploading(kind);
    try {
      const path = await api.upload('rutinas', a.uri, a.mimeType ?? (kind === 'cover' ? 'image/jpeg' : 'video/mp4'));
      if (kind === 'cover') set('cover_path', path); else setItem(kind, { video_path: path });
    } catch (e) { Alert.alert('No se pudo subir', (e as Error).message); }
    finally { setUploading(null); }
  };

  const validate = (): string | null => {
    if (!t.name || t.name.trim().length < 2) return 'Introduce el nombre de la rutina.';
    const w = t.work_s ?? 0, r = t.rest_s ?? -1, c = t.cycles ?? 0;
    if (!(w >= 5 && w <= 900)) return 'Trabajo entre 5 y 900 segundos.';
    if (!(r >= 0 && r <= 600)) return 'Descanso entre 0 y 600 segundos.';
    if (!(c >= 1 && c <= 30)) return 'Ciclos entre 1 y 30.';
    if (items.length === 0) return 'Añade al menos un ejercicio.';
    for (const x of items) {
      if (x.duration_s != null && !(x.duration_s >= 5 && x.duration_s <= 900)) return `Tiempo no válido en ${x.exercise.name}.`;
      if (x.rest_s != null && !(x.rest_s >= 0 && x.rest_s <= 600)) return `Descanso no válido en ${x.exercise.name}.`;
      if (x.sets != null && !(x.sets >= 1 && x.sets <= 20)) return `Series no válidas en ${x.exercise.name}.`;
      if (x.reps != null && !(x.reps >= 1 && x.reps <= 200)) return `Repeticiones no válidas en ${x.exercise.name}.`;
      if (x.weight_kg != null && (Number.isNaN(x.weight_kg) || x.weight_kg < 0 || x.weight_kg > 500)) return `Carga no válida en ${x.exercise.name}.`;
    }
    return null;
  };

  const save = async (thenAssign: boolean) => {
    setError(null);
    const v = validate(); if (v) { setError(v); return; }
    try {
      const newId = await api.saveTemplate({ ...t, name: t.name!.trim(), category: t.category as WorkoutCategory }, items);
      if (thenAssign) router.replace({ pathname: '/asignar/[templateId]', params: { templateId: newId, clientId: t.client_id ?? clientId ?? '' } });
      else if (isNew) router.replace({ pathname: '/rutina/[id]', params: { id: newId } });
      else { Alert.alert('Guardado', 'La rutina se ha actualizado. Los clientes que la tienen asignada verán los cambios al actualizar.'); loaded.reload(); }
    } catch (e) { setError((e as Error).message); }
  };

  const clients = loaded.data?.clients ?? [];

  return (
    <Screen>
      <BackHeader title={isNew ? 'Nueva rutina' : 'Editar rutina'} right={!isNew ? (
        <Pressable accessibilityLabel="Duplicar rutina" hitSlop={10} onPress={async () => { const nid = await api.duplicateTemplate(id, null); router.replace({ pathname: '/rutina/[id]', params: { id: nid } }); }}>
          <Caption style={{ color: colors.gold }}>DUPLICAR</Caption>
        </Pressable>
      ) : undefined} />
      <ErrorBanner message={loaded.error} onRetry={loaded.refresh} />
      <Title>{t.name || 'NUEVA RUTINA'}</Title>
      <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>Duración estimada: {formatDuration(planDurationS(plan))} · {items.length} ejercicios</Caption>

      <SectionTitle>1 · DATOS</SectionTitle>
      <Field label="Nombre" value={t.name ?? ''} onChangeText={(v) => set('name', v)} placeholder="Ej.: Boxeo técnico — semana 1" />
      <Field label="Objetivo" value={t.goal ?? ''} onChangeText={(v) => set('goal', v)} />
      <Field label="Descripción / instrucciones generales" value={t.description ?? ''} onChangeText={(v) => set('description', v)} multiline />
      <Caption style={{ marginBottom: 8 }}>CATEGORÍA</Caption>
      <Chips<WorkoutCategory> value={(t.category as WorkoutCategory) ?? 'boxeo'} onChange={(v) => set('category', v)} options={(['boxeo', 'fuerza', 'hiit', 'preparacion_fisica', 'funcional'] as const).map((c) => ({ value: c, label: categoryLabel[c] }))} />
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>NIVEL</Caption>
      <Chips<TrainingLevel> value={(t.level as TrainingLevel) ?? 'inicial'} onChange={(v) => set('level', v)} options={(['inicial', 'intermedio', 'avanzado'] as const).map((c) => ({ value: c, label: levelLabel[c] }))} />
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>CLIENTE (RUTINA INDIVIDUAL)</Caption>
      <Chips<string> value={t.client_id ?? 'general'} onChange={(v) => set('client_id', v === 'general' ? null : v)}
        options={[{ value: 'general', label: 'General (plantilla)' }, ...clients.filter((c) => c.status === 'activa' || c.id === t.client_id).map((c) => ({ value: c.id, label: c.profile?.full_name || c.profile?.email || 'Cliente' }))]} />
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>IMAGEN DE PORTADA</Caption>
      <MediaImage path={t.cover_path} style={{ height: 120, borderRadius: 10 }} />
      <Row style={{ marginTop: 8 }}>
        <Button small variant="outline" title={t.cover_path ? 'CAMBIAR FOTO' : 'SUBIR FOTO'} loading={uploading === 'cover'} onPress={() => pickMedia('cover')} />
        {t.cover_path ? <Button small variant="ghost" title="QUITAR" onPress={() => set('cover_path', null)} /> : null}
      </Row>

      <SectionTitle>2 · CRONÓMETRO</SectionTitle>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Trabajo (s)" keyboardType="number-pad" value={str(t.work_s)} onChangeText={(v) => set('work_s', num(v) as number)} /></View>
        <View style={{ flex: 1 }}><Field label="Descanso (s)" keyboardType="number-pad" value={str(t.rest_s)} onChangeText={(v) => set('rest_s', num(v) as number)} /></View>
      </Row>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Ciclos" keyboardType="number-pad" value={str(t.cycles)} onChangeText={(v) => set('cycles', num(v) as number)} /></View>
        <View style={{ flex: 1 }}><Field label="Preparación (s)" keyboardType="number-pad" value={str(t.prep_s)} onChangeText={(v) => set('prep_s', num(v) as number)} /></View>
      </Row>
      <Checkbox checked={!!t.allow_skip} onChange={(v) => set('allow_skip', v)}><Body>Permitir al cliente saltar ejercicios</Body></Checkbox>

      <SectionTitle action={<Button small title="+ EJERCICIO" onPress={() => setPicker(true)} />}>3 · EJERCICIOS</SectionTitle>
      {items.map((x, i) => (
        <Card key={x.key} style={{ marginBottom: spacing.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Heading style={{ flex: 1 }}>{String(i + 1).padStart(2, '0')}. {x.exercise.name.toUpperCase()}</Heading>
            <Row gap={14}>
              <Pressable onPress={() => move(i, -1)} accessibilityLabel="Subir" hitSlop={8}><Caption style={{ color: colors.gold, fontSize: 16 }}>↑</Caption></Pressable>
              <Pressable onPress={() => move(i, 1)} accessibilityLabel="Bajar" hitSlop={8}><Caption style={{ color: colors.gold, fontSize: 16 }}>↓</Caption></Pressable>
              <Pressable onPress={() => setItems((o) => o.filter((y) => y.key !== x.key))} accessibilityLabel="Quitar" hitSlop={8}><Icon name="close" size={16} color={colors.danger} /></Pressable>
            </Row>
          </Row>
          <Spacer h={8} />
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}><Field label="Tiempo (s)" keyboardType="number-pad" value={str(x.duration_s)} placeholder={str(t.work_s)} onChangeText={(v) => setItem(x.key, { duration_s: num(v) })} /></View>
            <View style={{ flex: 1 }}><Field label="Descanso (s)" keyboardType="number-pad" value={str(x.rest_s)} placeholder={str(t.rest_s)} onChangeText={(v) => setItem(x.key, { rest_s: num(v) })} /></View>
          </Row>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}><Field label="Series" keyboardType="number-pad" value={str(x.sets)} onChangeText={(v) => setItem(x.key, { sets: num(v) })} /></View>
            <View style={{ flex: 1 }}><Field label="Reps" keyboardType="number-pad" value={str(x.reps)} onChangeText={(v) => setItem(x.key, { reps: num(v) })} /></View>
            <View style={{ flex: 1 }}><Field label="Carga (kg)" keyboardType="decimal-pad" value={str(x.weight_kg)} onChangeText={(v) => setItem(x.key, { weight_kg: parseDecimal(v) })} /></View>
          </Row>
          <Field label="Instrucciones para esta rutina" value={x.instructions ?? ''} placeholder={x.exercise.instructions ?? ''} onChangeText={(v) => setItem(x.key, { instructions: v || null })} multiline />
          <Row>
            <Button small variant="outline" title={x.video_path ? 'CAMBIAR VÍDEO' : 'SUBIR VÍDEO'} loading={uploading === x.key} onPress={() => pickMedia(x.key)} />
            {x.video_path ? <Button small variant="ghost" title="QUITAR VÍDEO" onPress={() => setItem(x.key, { video_path: null })} /> : null}
          </Row>
        </Card>
      ))}
      {items.length === 0 ? <Body muted>Añade ejercicios desde la biblioteca.</Body> : null}

      <Spacer h={16} />
      <ErrorBanner message={error} />
      <Button title="GUARDAR Y ASIGNAR" onPress={() => save(true)} />
      <Spacer h={8} />
      <Button title="GUARDAR" variant="outline" onPress={() => save(false)} />
      {!isNew ? (
        <>
          <Spacer h={8} />
          <Button title="ARCHIVAR RUTINA" variant="ghost" onPress={() => Alert.alert('Archivar', 'La rutina dejará de aparecer en el listado. Las asignaciones existentes se mantienen.', [
            { text: 'Cancelar' }, { text: 'Archivar', style: 'destructive', onPress: async () => { await api.archiveTemplate(id); router.back(); } },
          ])} />
        </>
      ) : null}

      <ExercisePicker visible={picker} exercises={loaded.data?.exercises ?? []} onClose={() => setPicker(false)} onPick={addExercise} />
    </Screen>
  );
}

function ExercisePicker({ visible, exercises, onClose, onPick }: { visible: boolean; exercises: Exercise[]; onClose: () => void; onPick: (e: Exercise) => void }) {
  const [q, setQ] = useState('');
  const rows = exercises.filter((e) => !q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
        <BackHeader title="Biblioteca" right={<Pressable onPress={onClose}><Icon name="close" /></Pressable>} />
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Field label="Buscar ejercicio" value={q} onChangeText={setQ} autoFocus />
        </View>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0 }}>
          {rows.map((e) => (
            <Card key={e.id} onPress={() => onPick(e)} style={{ marginBottom: spacing.sm }}>
              <Heading>{e.name}</Heading>
              <Caption style={{ letterSpacing: 0.3 }}>{levelLabel[e.level]}{e.default_duration_s ? ` · ${e.default_duration_s} s` : ''}{e.default_reps ? ` · ${e.default_sets ?? ''}×${e.default_reps}` : ''}{!e.is_published ? ' · Oculto' : ''}</Caption>
            </Card>
          ))}
          <Button variant="ghost" title="+ CREAR EJERCICIO NUEVO" onPress={() => { onClose(); router.push({ pathname: '/ejercicio/[id]', params: { id: 'nuevo' } }); }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
