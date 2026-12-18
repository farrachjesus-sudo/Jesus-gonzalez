import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { colors, signedUrl, useAuth, Icon, type IconName } from '@farrach/shared';

/** Imagen de un bucket privado (URL firmada). Si no hay imagen, muestra un fondo de marca. */
export function MediaImage({ bucket = 'exercise-media', path, style, icon = 'glove' }: {
  bucket?: string; path: string | null | undefined; style?: StyleProp<ViewStyle>; icon?: IconName;
}) {
  const { client } = useAuth();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUri(null);
    if (path) signedUrl(client, bucket, path).then((u) => { if (alive) setUri(u); });
    return () => { alive = false; };
  }, [client, bucket, path]);
  return (
    <View style={[{ backgroundColor: colors.cardAlt, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" transition={200} />
      ) : (
        <Icon name={icon} size={36} color={colors.goldDim} />
      )}
    </View>
  );
}
