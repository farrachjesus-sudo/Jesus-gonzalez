import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme';

/**
 * Cronómetro circular premium.
 * `progress` es la fracción consumida del tramo (0..1): el anillo dorado se vacía.
 */
export function CircularTimer({
  size = 280, progress, phaseLabel, time, cycleLabel, exercise, phase,
}: {
  size?: number; progress: number; phaseLabel: string; time: string; cycleLabel: string; exercise: string;
  phase: 'prep' | 'work' | 'rest' | 'done' | 'idle';
}) {
  const stroke = 12;
  const r = (size - stroke) / 2 - 6;
  const c = 2 * Math.PI * r;
  const left = Math.max(0, Math.min(1, 1 - progress));
  const ringColor = phase === 'rest' ? colors.white : colors.gold;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible accessibilityRole="timer" accessibilityLabel={`${phaseLabel}. ${time}. ${cycleLabel}. ${exercise}`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#E3C58E" />
            <Stop offset="1" stopColor={colors.gold} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r + 9} stroke={colors.goldFaint} strokeWidth={1} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#1E1E1E" strokeWidth={stroke} fill={colors.black} />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={ringColor === colors.gold ? 'url(#gold)' : ringColor}
          strokeWidth={stroke} strokeLinecap="round" fill="none"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - left)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ color: colors.gold, fontSize: 13, fontWeight: '800', letterSpacing: 4 }}>{phaseLabel}</Text>
      <Text style={{ color: colors.white, fontSize: size * 0.24, fontWeight: '800', fontVariant: ['tabular-nums'], marginVertical: 2 }}>{time}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 2 }}>{cycleLabel}</Text>
      <Text numberOfLines={1} style={{ color: colors.white, fontSize: 17, fontWeight: '800', letterSpacing: 1.5, marginTop: 8, maxWidth: size * 0.7, textAlign: 'center' }}>{exercise}</Text>
    </View>
  );
}
