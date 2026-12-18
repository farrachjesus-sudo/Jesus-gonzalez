import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Caption, Loading, colors, radius, signedUrl, useAuth } from '@farrach/shared';

/** Vídeo de demostración privado (URL firmada de Supabase Storage). */
export function ExerciseVideo({ path }: { path: string }) {
  const { client } = useAuth();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    signedUrl(client, 'exercise-media', path).then((u) => { if (!alive) return; if (u) setUri(u); else setFailed(true); });
    return () => { alive = false; };
  }, [client, path]);
  if (failed) return <Caption>No se pudo cargar el vídeo.</Caption>;
  if (!uri) return <View style={{ height: 220 }}><Loading label="Cargando vídeo…" /></View>;
  return <Player uri={uri} />;
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; });
  return (
    <VideoView player={player} nativeControls contentFit="contain" fullscreenOptions={{ enable: true }}
      style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.cardAlt, borderRadius: radius.md }} />
  );
}
