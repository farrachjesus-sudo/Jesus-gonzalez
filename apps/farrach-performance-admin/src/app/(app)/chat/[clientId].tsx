import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Caption, Empty, ErrorBanner, Loading, Row, colors, formatDateTime, radius, spacing, useLoader, useRealtime, useSessionUser } from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { BackHeader } from '@/components/Header';

export default function Chat() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const conv = useLoader(async () => ({ c: await api.conversationFor(clientId), client: await api.client(clientId) }), [clientId]);
  const convId = conv.data?.c.id;
  const msgs = useLoader(async () => (convId ? api.messages(convId) : []), [convId]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList>(null);
  useRealtime(db, `chat-${clientId}`, convId ? [{ table: 'messages', filter: `conversation_id=eq.${convId}` }] : [], msgs.reload, !!convId);
  useEffect(() => { if (convId && msgs.data?.length) api.markRead(convId).catch(() => {}); }, [api, convId, msgs.data?.length]);
  if (conv.loading) return <Loading />;
  const send = async () => {
    if (!convId || !text.trim()) return;
    setError(null);
    try { await api.send(convId, text); setText(''); msgs.reload(); } catch (e) { setError((e as Error).message); }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
      <BackHeader title={conv.data?.client.profile?.full_name ?? 'Chat'} />
      <ErrorBanner message={conv.error ?? msgs.error ?? error} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList ref={list} data={msgs.data ?? []} keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Empty title="Inicia la conversación" />}
          renderItem={({ item }) => {
            const mine = item.sender_id === userId;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
                <View style={{ backgroundColor: mine ? colors.gold : colors.card, borderRadius: radius.md, padding: spacing.md, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                  <Text style={{ color: mine ? colors.black : colors.white, fontSize: 15 }}>{item.body}</Text>
                </View>
                <Caption style={{ fontSize: 10, letterSpacing: 0.3, marginTop: 2, alignSelf: mine ? 'flex-end' : 'flex-start' }}>
                  {formatDateTime(item.created_at)}{mine && item.read_at ? ' · Leído' : ''}
                </Caption>
              </View>
            );
          }} />
        <Row style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
          <TextInput value={text} onChangeText={setText} placeholder="Escribe un mensaje…" placeholderTextColor={colors.textFaint} multiline maxLength={2000}
            style={{ flex: 1, color: colors.white, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 10, maxHeight: 120, fontSize: 15 }} />
          <Button small title="ENVIAR" onPress={send} disabled={!text.trim()} />
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
