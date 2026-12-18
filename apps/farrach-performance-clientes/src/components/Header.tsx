import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icon, colors, spacing } from '@farrach/shared';

/** Cabecera de pantallas secundarias con botón atrás. */
export function BackHeader({ title, right }: { title?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm }}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12}
        accessibilityRole="button" accessibilityLabel="Atrás" style={{ padding: 6 }}>
        <Icon name="back" size={24} />
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, color: colors.white, fontSize: 15, fontWeight: '800', letterSpacing: 2 }}>
        {title?.toUpperCase()}
      </Text>
      {right}
    </View>
  );
}
