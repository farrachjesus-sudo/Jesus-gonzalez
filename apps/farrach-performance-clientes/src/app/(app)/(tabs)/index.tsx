import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  Badge, Body, Button, Caption, Card, Empty, ErrorBanner, Heading, Icon, Label, Row, Screen, SectionTitle, Spacer,
  Title, Wordmark, brand, categoryLabel, colors, formatDateTime, formatDuration, levelLabel, planDurationS,
  planFromAssignment, spacing, todayCR, useLoader, useRealtime, useSessionUser, type IconName, type WorkoutCategory,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { MediaImage } from '@/components/MediaImage';
import { useClient } from '@/lib/clientContext';

const AREAS: { cat: WorkoutCategory; label: string; icon: IconName }[] = [
  { cat: 'boxeo', label: 'BOXEO', icon: 'glove' },
  { cat: 'fuerza', label: 'FUERZA', icon: 'dumbbell' },
  { cat: 'hiit', label: 'HIIT', icon: 'bolt' },
  { cat: 'preparacion_fisica', label: 'PREPARACIÓN', icon: 'chart' },
];

export default function Home() {
  const api = useApi();
  const { client: db, userId, profile } = useSessionUser();
  const { settings } = useClient();
  const data = useLoader(async () => {
    const now = new Date();
    const [today, unread, bookings, blocks] = await Promise.all([
      api.todayAssignment(), api.unreadCount(), api.myBookings(), api.contentBlocks(),
    ]);
    const next = bookings
      .filter((b) => (b.status === 'confirmada' || b.status === 'solicitada') && new Date(b.appointment.starts_at) > now)
      .sort((a, b) => a.appointment.starts_at.localeCompare(b.appointment.starts_at))[0] ?? null;
    return { today, unread, next, blocks };
  }, []);
  // Sincronización: nuevas rutinas, notificaciones y reservas aparecen solas
  useRealtime(db, 'home', [
    { table: 'workout_assignments', filter: `client_id=eq.${userId}` },
    { table: 'notifications', filter: `user_id=eq.${userId}` },
    { table: 'appointment_bookings', filter: `client_id=eq.${userId}` },
  ], data.reload);

  const a = data.data?.today;
  const plan = a ? planFromAssignment(a, 'fuerte', settings?.intensity_presets) : null;
  const firstName = (profile?.full_name ?? '').split(' ')[0];
  const message = data.data?.blocks.find((b) => b.key === 'mensaje_inicio');

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.push('/perfil')} accessibilityLabel="Mi perfil" hitSlop={10}><Icon name="user" /></Pressable>
        <Wordmark size="sm" />
        <Pressable onPress={() => router.push('/notificaciones')} accessibilityLabel={`Notificaciones, ${data.data?.unread ?? 0} sin leer`} hitSlop={10}>
          <Icon name="bell" />
          {data.data?.unread ? (
            <View style={{ position: 'absolute', top: -4, right: -6, backgroundColor: colors.gold, borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.black, fontSize: 10, fontWeight: '900' }}>{data.data.unread > 9 ? '9+' : data.data.unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </Row>
      <Spacer h={spacing.xl} />
      <Caption>BIENVENIDO,</Caption>
      <Title style={{ fontSize: 26 }}>{firstName ? firstName.toUpperCase() : 'ATLETA'}</Title>
      <ErrorBanner message={data.error} onRetry={data.refresh} />

      <SectionTitle>MI ENTRENAMIENTO DE HOY</SectionTitle>
      {a && plan ? (
        <Card style={{ padding: 0, overflow: 'hidden' }} active>
          <MediaImage path={a.template.cover_path} style={{ height: 160 }} icon={a.template.category === 'fuerza' ? 'dumbbell' : 'glove'} />
          <View style={{ padding: spacing.lg }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Badge label={categoryLabel[a.template.category]} />
              <Badge label={a.scheduled_date === todayCR() ? 'Hoy' : 'Pendiente'} tone={a.scheduled_date === todayCR() ? 'success' : 'muted'} />
            </Row>
            <Spacer h={10} />
            <Heading style={{ fontSize: 20 }}>{a.template.name.toUpperCase()}</Heading>
            {a.template.goal ? <Body muted style={{ marginTop: 4 }}>{a.template.goal}</Body> : null}
            <Spacer h={12} />
            <Row gap={spacing.lg} style={{ flexWrap: 'wrap' }}>
              <Caption>{formatDuration(planDurationS(plan))}</Caption>
              <Caption>{a.template.exercises.length} EJERCICIOS</Caption>
              <Caption>{levelLabel[a.template.level].toUpperCase()}</Caption>
              <Caption>{plan.cycles} CICLOS</Caption>
            </Row>
            <Spacer h={16} />
            <Button title="INICIAR ENTRENAMIENTO" onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: a.id } })} />
          </View>
        </Card>
      ) : !data.loading ? (
        <Card><Empty title="Sin entrenamiento asignado" message="Tu entrenador preparará tu planificación. Aparecerá aquí automáticamente." /></Card>
      ) : null}

      <SectionTitle>ÁREAS</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {AREAS.map((x) => (
          <Card key={x.cat} onPress={() => router.push({ pathname: '/categoria/[cat]', params: { cat: x.cat } })}
            style={{ width: '48%' as unknown as number, flexGrow: 1, alignItems: 'center', paddingVertical: spacing.xl }} accessibilityLabel={x.label}>
            <Icon name={x.icon} size={30} />
            <Spacer h={8} />
            <Label style={{ color: colors.white }}>{x.label}</Label>
          </Card>
        ))}
      </View>

      {data.data?.next ? (
        <>
          <SectionTitle>PRÓXIMA SESIÓN</SectionTitle>
          <Card onPress={() => router.push('/calendario')}>
            <Heading>{data.data.next.appointment.title}</Heading>
            <Body muted>{formatDateTime(data.data.next.appointment.starts_at)}</Body>
            <Spacer h={8} />
            <Badge label={data.data.next.status === 'confirmada' ? 'Confirmada' : 'Pendiente de confirmar'} tone={data.data.next.status === 'confirmada' ? 'success' : 'warning'} />
          </Card>
        </>
      ) : null}

      <Spacer h={spacing.xxl} />
      <Label style={{ textAlign: 'center', letterSpacing: 3 }}>{message?.title ?? 'ENTRENA CON PROPÓSITO.'}</Label>
      <Caption style={{ textAlign: 'center', marginTop: 6 }}>{message?.body ?? brand.pillars}</Caption>
    </Screen>
  );
}
