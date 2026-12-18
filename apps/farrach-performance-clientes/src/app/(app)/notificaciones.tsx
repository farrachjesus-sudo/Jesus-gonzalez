import { useEffect } from 'react';
import { Body, Caption, Card, Empty, ErrorBanner, Heading, Screen, colors, formatDateTime, spacing, useLoader, useRealtime, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function Notificaciones() {
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const list = useLoader(() => api.notifications(), []);
  useRealtime(db, 'notif', [{ table: 'notifications', filter: `user_id=eq.${userId}` }], list.reload);
  useEffect(() => {
    if (list.data?.some((n) => !n.read_at)) api.markNotificationsRead().catch(() => {});
  }, [api, list.data]);
  return (
    <Screen refreshing={list.refreshing} onRefresh={list.refresh}>
      <BackHeader title="Notificaciones" />
      <ErrorBanner message={list.error} onRetry={list.refresh} />
      {(list.data ?? []).map((n) => (
        <Card key={n.id} active={!n.read_at} style={{ marginBottom: spacing.sm }}>
          <Caption style={{ color: colors.gold }}>{n.title}</Caption>
          <Heading style={{ fontSize: 15, marginTop: 4, fontWeight: '600' }}>{n.body}</Heading>
          <Body muted style={{ fontSize: 12, marginTop: 4 }}>{formatDateTime(n.created_at)}</Body>
        </Card>
      ))}
      {!list.loading && (list.data ?? []).length === 0 ? <Empty title="Sin notificaciones" /> : null}
    </Screen>
  );
}
