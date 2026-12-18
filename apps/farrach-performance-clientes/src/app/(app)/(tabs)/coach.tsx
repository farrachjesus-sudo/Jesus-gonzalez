import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button, Caption, Empty, ErrorBanner, Heading, Loading, Row, brand, colors, formatDateTime, radius, spacing,
  useLoader, useRealtime, useSessionUser,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';

export default function Coach() {
  const api = useApi();
  const { client: db, userId } = useSessionUser();
  const conv = useLoader(() => api.conversation(), []);
  const convId = conv.data?.id;
  const msgs = useLoader(async () => (convId ? api.messages(convId) : []), [convId]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList>(null);
  useRealtime(db, 'chat', convId ? [{ table: 'messages', filter: `conversation_id=eq.${convId}` }] : [], msgs.reload, !!convId);

  useEffect(() => { if (convId && msgs.data?.length) api.markRead(convId).catch(() => {}); }, [api, convId, msgs.data?.length]);

  const send = async () => {
    if (!convId || !text.trim()) return;
    setError(null);
    try { await api.send(convId, text); setText(''); msgs.reload(); } catch (e) { setError((e as Error).message); }
  };

  if (conv.loading) return <Loading />;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.black }}>
      <View style={{ padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Heading>MI ENTRENADOR</Heading>
        <Caption style={{ marginTop: 4, letterSpacing: 0.3 }}>{brand.motto}</Caption>
      </View>
      <ErrorBanner message={conv.error ?? msgs.error ?? error} onRetry={msgs.refresh} />
      {!convId ? <Empty title="Mensajería no disponible" message="Tu conversación se habilitará cuando tu cuenta esté activa." /> : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            ref={list}
            data={msgs.data ?? []}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            refreshing={msgs.refreshing}
            onRefresh={msgs.refresh}
            ListEmptyComponent={<Empty title="Escribe a tu entrenador" message="Dudas sobre tu rutina, molestias o cambios de horario." />}
            renderItem={({ item }) => {
              const mine = item.sender_id === userId;
              return (
                <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
                  <View style={{ backgroundColor: mine ? colors.gold : colors.card, borderRadius: radius.md, padding: spacing.md, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                    {!mine ? <Text style={{ color: colors.gold, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 2 }}>ENTRENADOR</Text> : null}
                    <Text style={{ color: mine ? colors.black : colors.white, fontSize: 15 }}>{item.body}</Text>
                  </View>
                  <Caption style={{ fontSize: 10, letterSpacing: 0.3, marginTop: 2, alignSelf: mine ? 'flex-end' : 'flex-start' }}>
                    {formatDateTime(item.created_at)}{mine && item.read_at ? ' · Leído' : ''}{!mine && !item.read_at ? ' · Nuevo' : ''}
                  </Caption>
                </View>
              );
            }}
          />
          <Row style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
            <TextInput value={text} onChangeText={setText} placeholder="Escribe un mensaje…" placeholderTextColor={colors.textFaint}
              multiline maxLength={2000} accessibilityLabel="Mensaje"
              style={{ flex: 1, color: colors.white, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 10, maxHeight: 120, fontSize: 15 }} />
            <Button small title="ENVIAR" onPress={send} disabled={!text.trim()} />
          </Row>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
