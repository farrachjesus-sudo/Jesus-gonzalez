import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  Body, Button, Caption, Card, Checkbox, Chips, Divider, ErrorBanner, Field, Heading, Loading, Notice, Row, Screen,
  SectionTitle, Spacer, Title, formatCRC, intensityLabel, spacing, useLoader,
  type BusinessSettings, type ContentBlock, type IntensityLevel, type ServicePrice,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

type Tab = 'negocio' | 'precios' | 'contenido';

export default function Configuracion() {
  const [tab, setTab] = useState<Tab>('negocio');
  return (
    <Screen>
      <BackHeader title="Configuración" />
      <Title>CONFIGURACIÓN</Title>
      <Spacer h={12} />
      <Chips<Tab> value={tab} onChange={setTab} options={[{ value: 'negocio', label: 'Negocio y cronómetro' }, { value: 'precios', label: 'Precios' }, { value: 'contenido', label: 'Contenido visible' }]} />
      <Spacer h={8} />
      {tab === 'negocio' ? <Negocio /> : tab === 'precios' ? <Precios /> : <Contenido />}
    </Screen>
  );
}

function Negocio() {
  const api = useApi();
  const data = useLoader(() => api.settings(), []);
  const [s, setS] = useState<Partial<BusinessSettings>>({});
  const [presets, setPresets] = useState<Record<IntensityLevel, { work: string; rest: string }>>({ suave: { work: '', rest: '' }, fuerte: { work: '', rest: '' }, extremo: { work: '', rest: '' } });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!data.data) return;
    setS(data.data);
    const p = data.data.intensity_presets;
    setPresets({
      suave: { work: String(p.suave.work), rest: String(p.suave.rest) },
      fuerte: { work: String(p.fuerte.work), rest: String(p.fuerte.rest) },
      extremo: { work: String(p.extremo.work), rest: String(p.extremo.rest) },
    });
  }, [data.data]);
  if (data.loading) return <Loading />;
  const set = <K extends keyof BusinessSettings>(k: K) => (v: string) => setS((o) => ({ ...o, [k]: v }));
  const save = async () => {
    setError(null); setMsg(null);
    const fee = Number(s.registration_fee_crc), hrs = Number(s.booking_cancel_hours), w = Number(s.default_work_s), r = Number(s.default_rest_s), c = Number(s.default_cycles), g = Number(s.max_group_size);
    if (!Number.isInteger(fee) || fee < 0) { setError('Cuota de inscripción no válida.'); return; }
    if (!(g >= 2 && g <= 6)) { setError('El tamaño máximo de grupo es de 2 a 6 personas.'); return; }
    const ip: Record<string, { work: number; rest: number }> = {};
    for (const k of ['suave', 'fuerte', 'extremo'] as const) {
      const pw = Number(presets[k].work.replace(',', '.')), pr = Number(presets[k].rest.replace(',', '.'));
      if (!(pw >= 0.5 && pw <= 1.25) || !(pr >= 0.5 && pr <= 2)) { setError(`Intensidad ${intensityLabel[k]}: trabajo entre 0,5 y 1,25 y descanso entre 0,5 y 2.`); return; }
      ip[k] = { work: pw, rest: pr };
    }
    try {
      await api.saveSettings({
        business_name: s.business_name, slogan: s.slogan, registration_fee_crc: fee, booking_cancel_hours: hrs, max_group_size: g,
        default_work_s: w, default_rest_s: r, default_cycles: c, intensity_presets: ip as BusinessSettings['intensity_presets'],
        contact_email: s.contact_email || null, contact_phone: s.contact_phone || null, whatsapp: s.whatsapp || null, address: s.address || null,
        privacy_policy_url: s.privacy_policy_url || null, account_deletion_url: s.account_deletion_url || null, welcome_message: s.welcome_message,
      });
      setMsg('Configuración guardada. Los clientes verán los cambios al actualizar, sin publicar una nueva versión.');
      data.reload();
    } catch (e) { setError((e as Error).message); }
  };
  return (
    <>
      <SectionTitle>INSCRIPCIÓN Y RESERVAS</SectionTitle>
      <Field label="Cuota de inscripción (₡)" value={String(s.registration_fee_crc ?? '')} onChangeText={set('registration_fee_crc')} keyboardType="number-pad" hint={`Actual: ${formatCRC(data.data?.registration_fee_crc ?? 2000)}. Se aplica a solicitudes nuevas.`} />
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Cancelación (h antes)" value={String(s.booking_cancel_hours ?? '')} onChangeText={set('booking_cancel_hours')} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Máx. por grupo (2-6)" value={String(s.max_group_size ?? '')} onChangeText={set('max_group_size')} keyboardType="number-pad" /></View>
      </Row>
      <SectionTitle>CRONÓMETRO POR DEFECTO</SectionTitle>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}><Field label="Trabajo (s)" value={String(s.default_work_s ?? '')} onChangeText={set('default_work_s')} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Descanso (s)" value={String(s.default_rest_s ?? '')} onChangeText={set('default_rest_s')} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Ciclos" value={String(s.default_cycles ?? '')} onChangeText={set('default_cycles')} keyboardType="number-pad" /></View>
      </Row>
      <SectionTitle>INTENSIDADES (MULTIPLICADORES)</SectionTitle>
      <Caption style={{ letterSpacing: 0.3, marginBottom: 8 }}>Se aplican sobre los tiempos de cada rutina. Límites de seguridad: trabajo 0,5-1,25 · descanso 0,5-2 · descanso mínimo 10 s.</Caption>
      {(['suave', 'fuerte', 'extremo'] as const).map((k) => (
        <Row key={k} gap={spacing.sm}>
          <Heading style={{ width: 80 }}>{intensityLabel[k]}</Heading>
          <View style={{ flex: 1 }}><Field label="× Trabajo" value={presets[k].work} keyboardType="decimal-pad" onChangeText={(v) => setPresets((o) => ({ ...o, [k]: { ...o[k], work: v } }))} /></View>
          <View style={{ flex: 1 }}><Field label="× Descanso" value={presets[k].rest} keyboardType="decimal-pad" onChangeText={(v) => setPresets((o) => ({ ...o, [k]: { ...o[k], rest: v } }))} /></View>
        </Row>
      ))}
      <SectionTitle>MARCA Y CONTACTO</SectionTitle>
      <Field label="Nombre" value={s.business_name ?? ''} onChangeText={set('business_name')} />
      <Field label="Eslogan" value={s.slogan ?? ''} onChangeText={set('slogan')} />
      <Field label="Mensaje de bienvenida" value={s.welcome_message ?? ''} onChangeText={set('welcome_message')} />
      <Field label="Correo de contacto" value={s.contact_email ?? ''} onChangeText={set('contact_email')} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Teléfono" value={s.contact_phone ?? ''} onChangeText={set('contact_phone')} keyboardType="phone-pad" />
      <Field label="WhatsApp / SINPE Móvil" value={s.whatsapp ?? ''} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <Field label="Dirección" value={s.address ?? ''} onChangeText={set('address')} />
      <Field label="URL política de privacidad" value={s.privacy_policy_url ?? ''} onChangeText={set('privacy_policy_url')} autoCapitalize="none" />
      <Field label="URL eliminación de cuenta" value={s.account_deletion_url ?? ''} onChangeText={set('account_deletion_url')} autoCapitalize="none" />
      {msg ? <Notice tone="success">{msg}</Notice> : null}
      <ErrorBanner message={error ?? data.error} />
      <Button title="GUARDAR CONFIGURACIÓN" onPress={save} />
    </>
  );
}

function Precios() {
  const api = useApi();
  const list = useLoader(() => api.prices(), []);
  const [edit, setEdit] = useState<Partial<ServicePrice> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!edit) return;
    setError(null);
    const amount = Number(String(edit.amount_crc ?? '').replace(/[.\s₡]/g, ''));
    if (!edit.name || edit.name.trim().length < 2 || !Number.isInteger(amount) || amount < 0) { setError('Nombre e importe en colones obligatorios.'); return; }
    try { await api.savePrice({ ...edit, name: edit.name.trim(), amount_crc: amount }); setEdit(null); list.reload(); } catch (e) { setError((e as Error).message); }
  };
  return (
    <>
      <SectionTitle action={<Button small title="+ TARIFA" onPress={() => setEdit({ is_active: true, sort_order: (list.data?.length ?? 0) + 1 })} />}>TARIFAS DE SERVICIOS</SectionTitle>
      <Caption style={{ letterSpacing: 0.3, marginBottom: 8 }}>Servicios presenciales (sesiones 1:1, grupos, paquetes). La app no cobra pagos.</Caption>
      {(list.data ?? []).map((p) => (
        <Card key={p.id} style={{ marginBottom: spacing.sm, opacity: p.is_active ? 1 : 0.5 }} onPress={() => setEdit(p)}>
          <Row style={{ justifyContent: 'space-between' }}><Heading>{p.name}</Heading><Heading>{formatCRC(p.amount_crc)}</Heading></Row>
          {p.description ? <Body muted style={{ fontSize: 13 }}>{p.description}</Body> : null}
        </Card>
      ))}
      {edit ? (
        <Card active>
          <Field label="Nombre" value={edit.name ?? ''} onChangeText={(v) => setEdit((o) => ({ ...o, name: v }))} />
          <Field label="Importe (₡)" value={edit.amount_crc != null ? String(edit.amount_crc) : ''} keyboardType="number-pad" onChangeText={(v) => setEdit((o) => ({ ...o, amount_crc: v as unknown as number }))} />
          <Field label="Descripción" value={edit.description ?? ''} onChangeText={(v) => setEdit((o) => ({ ...o, description: v || null }))} multiline />
          <Checkbox checked={!!edit.is_active} onChange={(v) => setEdit((o) => ({ ...o, is_active: v }))}><Body>Activa</Body></Checkbox>
          <Spacer h={12} />
          <ErrorBanner message={error} />
          <Row><Button small title="GUARDAR" onPress={save} /><Button small variant="ghost" title="CANCELAR" onPress={() => setEdit(null)} />
            {edit.id ? <Button small variant="danger" title="ELIMINAR" onPress={() => Alert.alert('Eliminar tarifa', '¿Eliminar esta tarifa?', [{ text: 'No' }, { text: 'Eliminar', style: 'destructive', onPress: async () => { await api.deletePrice(edit.id!); setEdit(null); list.reload(); } }])} /> : null}
          </Row>
        </Card>
      ) : null}
    </>
  );
}

function Contenido() {
  const api = useApi();
  const list = useLoader(() => api.blocks(), []);
  const [edit, setEdit] = useState<Partial<ContentBlock> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!edit) return;
    setError(null);
    if (!edit.key || !/^[a-z0-9_]{2,60}$/.test(edit.key) || !edit.title?.trim()) { setError('Clave (minúsculas y _) y título obligatorios.'); return; }
    try { await api.saveBlock({ ...edit, key: edit.key, title: edit.title.trim() }); setEdit(null); list.reload(); } catch (e) { setError((e as Error).message); }
  };
  return (
    <>
      <SectionTitle action={<Button small title="+ BLOQUE" onPress={() => setEdit({ is_visible: true, sort_order: (list.data?.length ?? 0) + 1 })} />}>CONTENIDO PARA CLIENTES</SectionTitle>
      <Caption style={{ letterSpacing: 0.3, marginBottom: 8 }}>El bloque «mensaje_inicio» aparece en la pantalla principal de los clientes. Los cambios se ven sin actualizar la app.</Caption>
      {(list.data ?? []).map((b) => (
        <Card key={b.id} style={{ marginBottom: spacing.sm, opacity: b.is_visible ? 1 : 0.5 }} onPress={() => setEdit(b)}>
          <Caption>{b.key}</Caption>
          <Heading>{b.title}</Heading>
          {b.body ? <Body muted style={{ fontSize: 13 }}>{b.body}</Body> : null}
        </Card>
      ))}
      {edit ? (
        <Card active>
          <Field label="Clave" value={edit.key ?? ''} onChangeText={(v) => setEdit((o) => ({ ...o, key: v.toLowerCase() }))} autoCapitalize="none" editable={!edit.id} />
          <Field label="Título" value={edit.title ?? ''} onChangeText={(v) => setEdit((o) => ({ ...o, title: v }))} />
          <Field label="Texto" value={edit.body ?? ''} onChangeText={(v) => setEdit((o) => ({ ...o, body: v || null }))} multiline />
          <Checkbox checked={!!edit.is_visible} onChange={(v) => setEdit((o) => ({ ...o, is_visible: v }))}><Body>Visible para los clientes</Body></Checkbox>
          <Divider />
          <ErrorBanner message={error} />
          <Row><Button small title="GUARDAR" onPress={save} /><Button small variant="ghost" title="CANCELAR" onPress={() => setEdit(null)} />
            {edit.id ? <Button small variant="danger" title="ELIMINAR" onPress={async () => { await api.deleteBlock(edit.id!); setEdit(null); list.reload(); }} /> : null}
          </Row>
        </Card>
      ) : null}
    </>
  );
}
