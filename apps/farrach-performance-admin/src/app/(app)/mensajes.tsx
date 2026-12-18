import { router } from 'expo-router';
import { Badge, Empty, ErrorBanner, ListItem, Screen, Title, formatDateTime, useLoader, useRealtime, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function Mensajes() {
  const api = useApi();
  const { client: db } = useSessionUser();
  const data = useLoader(async () => ({ convs: await api.conversations(), unread: await api.unreadByConversation() }), []);
  useRealtime(db, 'msgs', [{ table: 'messages' }], data.reload);
  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <BackHeader title="Mensajes" />
      <Title>CONVERSACIONES</Title>
      <ErrorBanner message={data.error} onRetry={data.refresh} />
      {(data.data?.convs ?? []).map((c) => {
        const last = c.messages[0];
        const n = data.data?.unread.get(c.id) ?? 0;
        return (
          <ListItem key={c.id} title={c.client?.profile?.full_name ?? 'Cliente'} active={n > 0}
            subtitle={last ? `${last.body.slice(0, 60)} · ${formatDateTime(last.created_at)}` : 'Sin mensajes'}
            right={n ? <Badge label={`${n} nuevo${n > 1 ? 's' : ''}`} /> : undefined}
            onPress={() => router.push({ pathname: '/chat/[clientId]', params: { clientId: c.client_id } })} />
        );
      })}
      {!data.loading && (data.data?.convs ?? []).length === 0 ? <Empty title="Sin conversaciones" /> : null}
    </Screen>
  );
}
