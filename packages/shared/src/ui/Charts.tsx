import { Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { colors, spacing } from '../theme';

/** Gráfico de barras minimalista (semanas / meses). */
export function BarChart({ data, height = 140, unit = '' }: { data: { label: string; value: number }[]; height?: number; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  return (
    <View accessible accessibilityLabel={data.map((d) => `${d.label}: ${d.value}${unit}`).join(', ')}>
      <Svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
        <Line x1={0} y1={height - 0.5} x2={100} y2={height - 0.5} stroke={colors.border} strokeWidth={1} />
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 18);
          return <Rect key={i} x={i * w + w * 0.2} y={height - h} width={w * 0.6} height={Math.max(h, d.value ? 2 : 0)} rx={1.5}
            fill={i === data.length - 1 ? colors.gold : colors.goldDim} />;
        })}
      </Svg>
      <View style={{ flexDirection: 'row', marginTop: spacing.xs }}>
        {data.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: colors.white, fontSize: 11, fontWeight: '700' }}>{d.value}</Text>
            <Text style={{ color: colors.textFaint, fontSize: 9 }} numberOfLines={1}>{d.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Línea de evolución (peso corporal, cargas…). */
export function LineChart({ points, height = 140, unit = '' }: { points: { label: string; value: number }[]; height?: number; unit?: string }) {
  if (points.length === 0) return null;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const pad = 10;
  const xy = points.map((p, i) => {
    const x = points.length === 1 ? 50 : pad + (i * (100 - 2 * pad)) / (points.length - 1);
    const y = pad + (1 - (p.value - min) / span) * (height - 2 * pad);
    return { x, y };
  });
  return (
    <View accessible accessibilityLabel={`Evolución de ${points[0].value}${unit} a ${points[points.length - 1].value}${unit}`}>
      <Svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
        <Line x1={0} y1={height - 1} x2={100} y2={height - 1} stroke={colors.border} strokeWidth={1} />
        <Polyline points={xy.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={colors.gold} strokeWidth={1.5} />
        {xy.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={1.8} fill={i === xy.length - 1 ? colors.white : colors.gold} />)}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ color: colors.textFaint, fontSize: 10 }}>{points[0].label} · {points[0].value}{unit}</Text>
        <Text style={{ color: colors.white, fontSize: 10, fontWeight: '700' }}>{points[points.length - 1].label} · {points[points.length - 1].value}{unit}</Text>
      </View>
    </View>
  );
}

/** Agrupa fechas ISO por semana (lunes) o mes para los gráficos. */
export function bucketize(dates: string[], mode: 'week' | 'month', count: number, now = new Date()): { label: string; value: number }[] {
  const keys: { key: string; label: string }[] = [];
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const keyOf = (d: Date) => {
    if (mode === 'month') return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dow = (m.getUTCDay() + 6) % 7;
    m.setUTCDate(m.getUTCDate() - dow);
    return m.toISOString().slice(0, 10);
  };
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now);
    if (mode === 'month') { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); keys.push({ key: keyOf(d), label: meses[d.getUTCMonth()] }); }
    else { d.setUTCDate(d.getUTCDate() - i * 7); const k = keyOf(d); keys.push({ key: k, label: `${Number(k.slice(8, 10))}/${Number(k.slice(5, 7))}` }); }
  }
  const counts = new Map<string, number>();
  for (const iso of dates) { const k = keyOf(new Date(iso)); counts.set(k, (counts.get(k) ?? 0) + 1); }
  return keys.map((k) => ({ label: k.label, value: counts.get(k.key) ?? 0 }));
}
