import { View } from 'react-native';
import { Body, Card, Caption, Heading, Row, colors, spacing, type TemplateExerciseWithExercise } from '@farrach/shared';

/** Tarjeta deportiva oscura; el ejercicio activo se destaca con borde dorado. */
export function ExerciseCard({ item, index, seconds, active, onPress }: {
  item: TemplateExerciseWithExercise; index: number; seconds?: number | null; active?: boolean; onPress?: () => void;
}) {
  const e = item.exercise;
  const detail = [
    seconds ? `${seconds} segundos` : null,
    item.sets ? `${item.sets} series` : null,
    item.reps ? `${item.reps} repeticiones` : null,
    item.weight_kg ? `${Number(item.weight_kg)} kg` : null,
  ].filter(Boolean).join(' · ');
  return (
    <Card active={active} onPress={onPress} style={{ marginBottom: spacing.sm }} accessibilityLabel={`${index + 1}. ${e.name}`}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <Heading style={{ color: active ? colors.gold : colors.goldDim, fontSize: 18, width: 30 }}>{String(index + 1).padStart(2, '0')}.</Heading>
        <View style={{ flex: 1 }}>
          <Heading>{e.name.toUpperCase()}</Heading>
          {detail ? <Caption style={{ marginTop: 2, letterSpacing: 0.5, color: colors.gold }}>{detail}</Caption> : null}
          <Body muted style={{ marginTop: 6, fontSize: 13 }} numberOfLines={active ? undefined : 3}>
            {item.instructions || e.instructions || e.description}
          </Body>
        </View>
      </Row>
    </Card>
  );
}
