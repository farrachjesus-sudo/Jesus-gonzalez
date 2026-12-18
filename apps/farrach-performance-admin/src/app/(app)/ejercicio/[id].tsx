import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Body, Button, Caption, Checkbox, Chips, ErrorBanner, Field, Loading, Row, Screen, SectionTitle, Spacer, Title, levelLabel, parseDecimal, spacing, useLoader, type Exercise, type TrainingLevel } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';
import { MediaImage } from '@/components/MediaImage';

const n = (s: string) => (s.trim() === '' ? null : Number(s));
const s = (v: number | null | undefined) => (v == null ? '' : String(v));

export default function EjercicioEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'nuevo';
  const api = useApi();
  const data = useLoader(async () => ({ cats: await api.categories(), e: isNew ? null : await api.exercise(id) }), [id]);
  const [e, setE] = useState<Partial<Exercise>>({ level: 'inicial', is_published: true });
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'image' | 'video' | null>(null);
  useEffect(() => { if (data.data?.e) setE(data.data.e); else if (data.data?.cats[0] && !e.category_id) setE((o) => ({ ...o, category_id: data.data!.cats[0].id })); }, [data.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (data.loading) return <Loading />;
  const set = <K extends keyof Exercise>(k: K, v: Exercise[K] | null) => setE((o) => ({ ...o, [k]: v }));

  const upload = async (kind: 'image' | 'video', camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: kind === 'image' ? ['images'] : ['videos'], quality: 0.8, videoMaxDuration: 120 };
    if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return; }
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]) return;
    setUploading(kind);
    try {
      const a = res.assets[0];
      const path = await api.upload('ejercicios', a.uri, a.mimeType ?? (kind === 'image' ? 'image/jpeg' : 'video/mp4'));
      const old = kind === 'image' ? e.image_path : e.video_path;
      set(kind === 'image' ? 'image_path' : 'video_path', path);
      if (old && !isNew) { await api.saveExercise({ ...(e as Exercise), [kind === 'image' ? 'image_path' : 'video_path']: path }); await api.removeMedia(old); }
    } catch (err) { Alert.alert('No se pudo subir', (err as Error).message); }
    finally { setUploading(null); }
  };

  const save = async () => {
    setError(null);
    if (!e.name || e.name.trim().length < 2 || !e.category_id) { setError('Nombre y categoría son obligatorios.'); return; }
    try {
      const saved = await api.saveExercise({ ...e, name: e.name.trim(), category_id: e.category_id });
      if (isNew) router.replace({ pathname: '/ejercicio/[id]', params: { id: saved } }); else Alert.alert('Guardado', 'Ejercicio actualizado.');
    } catch (err) { setError((err as Error).message.includes('duplicate') ? 'Ya existe un ejercicio con ese nombre en la categoría.' : (err as Error).message); }
  };

  return (
    <Screen>
      <BackHeader title={isNew ? 'Nuevo ejercicio' : 'Editar ejercicio'} />
      <Title>{e.name || 'NUEVO EJERCICIO'}</Title>
      <ErrorBanner message={data.error} />
      <SectionTitle>DATOS</SectionTitle>
      <Field label="Nombre" value={e.name ?? ''} onChangeText={(v) => set('name', v)} />
      <Caption style={{ marginBottom: 8 }}>CATEGORÍA</Caption>
      <Chips<string> value={e.category_id ?? null} onChange={(v) => set('category_id', v)} options={(data.data?.cats ?? []).map((c) => ({ value: c.id, label: c.name }))} />
      <Spacer h={12} />
      <Caption style={{ marginBottom: 8 }}>NIVEL</Caption>
      <Chips<TrainingLevel> value={(e.level as TrainingLevel) ?? 'inicial'} onChange={(v) => set('level', v)} options={(['inicial', 'intermedio', 'avanzado'] as const).map((v) => ({ value: v, label: levelLabel[v] }))} />
      <Spacer h={12} />
      <Field label="Descripción" value={e.description ?? ''} onChangeText={(v) => set('description', v || null)} multiline />
      <Field label="Instrucciones técnicas" value={e.instructions ?? ''} onChangeText={(v) => set('instructions', v || null)} multiline />
      <Field label="Errores habituales" value={e.common_errors ?? ''} onChangeText={(v) => set('common_errors', v || null)} multiline />
      <Field label="Observaciones del entrenador" value={e.notes ?? ''} onChangeText={(v) => set('notes', v || null)} multiline />
      <SectionTitle>VALORES POR DEFECTO</SectionTitle>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Series" keyboardType="number-pad" value={s(e.default_sets)} onChangeText={(v) => set('default_sets', n(v))} /></View>
        <View style={{ flex: 1 }}><Field label="Reps" keyboardType="number-pad" value={s(e.default_reps)} onChangeText={(v) => set('default_reps', n(v))} /></View>
        <View style={{ flex: 1 }}><Field label="Peso (kg)" keyboardType="decimal-pad" value={s(e.default_weight_kg)} onChangeText={(v) => set('default_weight_kg', parseDecimal(v))} /></View>
      </Row>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Tiempo (s)" keyboardType="number-pad" value={s(e.default_duration_s)} onChangeText={(v) => set('default_duration_s', n(v))} /></View>
        <View style={{ flex: 1 }}><Field label="Descanso (s)" keyboardType="number-pad" value={s(e.default_rest_s)} onChangeText={(v) => set('default_rest_s', n(v))} /></View>
      </Row>
      <SectionTitle>FOTOGRAFÍA Y VÍDEO</SectionTitle>
      <MediaImage path={e.image_path} style={{ height: 150, borderRadius: 10 }} />
      <Row style={{ marginTop: 8, flexWrap: 'wrap' }}>
        <Button small variant="outline" title="GALERÍA" loading={uploading === 'image'} onPress={() => upload('image', false)} />
        <Button small variant="outline" title="CÁMARA" onPress={() => upload('image', true)} />
        {e.image_path ? <Button small variant="ghost" title="QUITAR" onPress={() => set('image_path', null)} /> : null}
      </Row>
      <Spacer h={12} />
      <Body muted>{e.video_path ? 'Vídeo de demostración cargado.' : 'Sin vídeo de demostración.'}</Body>
      <Row style={{ marginTop: 8, flexWrap: 'wrap' }}>
        <Button small variant="outline" title="SUBIR VÍDEO" loading={uploading === 'video'} onPress={() => upload('video', false)} />
        <Button small variant="outline" title="GRABAR" onPress={() => upload('video', true)} />
        {e.video_path ? <Button small variant="ghost" title="QUITAR" onPress={() => set('video_path', null)} /> : null}
      </Row>
      <Caption style={{ marginTop: 6, letterSpacing: 0.3 }}>Utiliza únicamente contenido propio o con licencia.</Caption>
      <Spacer h={16} />
      <Checkbox checked={!!e.is_published} onChange={(v) => set('is_published', v)}><Body>Visible para los clientes</Body></Checkbox>
      <Spacer h={16} />
      <ErrorBanner message={error} />
      <Button title="GUARDAR" onPress={save} />
      {!isNew ? <><Spacer h={8} /><Button variant="ghost" title="ELIMINAR" onPress={() => Alert.alert('Eliminar ejercicio', 'Solo se puede eliminar si no está en ninguna rutina ni resultado. Si lo está, ocúltalo.', [
        { text: 'Cancelar' }, { text: 'Eliminar', style: 'destructive', onPress: async () => { try { await api.deleteExercise(id); router.back(); } catch { Alert.alert('No se puede eliminar', 'El ejercicio está en uso. Desmarca «Visible para los clientes» para ocultarlo.'); } } },
      ])} /></> : null}
    </Screen>
  );
}
