import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, radius, spacing, type } from '../theme';

/* ------------------------------------------------------------------ */
/* Contenedores                                                         */
/* ------------------------------------------------------------------ */
export function Screen({
  children, scroll = true, refreshing, onRefresh, padded = true, edges = ['top'], style, footer,
}: {
  children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; padded?: boolean;
  edges?: Edge[]; style?: StyleProp<ViewStyle>; footer?: ReactNode;
}) {
  const inner = padded ? { padding: spacing.lg, paddingBottom: spacing.xxl * 2 } : undefined;
  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={inner}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.gold} colors={[colors.gold]} progressBackgroundColor={colors.card} />
          ) : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function Card({
  children, active, style, onPress, accessibilityLabel,
}: { children: ReactNode; active?: boolean; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  const body = <View style={[styles.card, active && styles.cardActive, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {body}
    </Pressable>
  );
}

export function Row({ children, style, gap = spacing.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Spacer({ h = spacing.lg }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.md }} />;
}

/* ------------------------------------------------------------------ */
/* Texto                                                                */
/* ------------------------------------------------------------------ */
export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.title, style]} accessibilityRole="header">{children}</Text>;
}
export function Heading({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.heading, style]}>{children}</Text>;
}
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.label, style]}>{children}</Text>;
}
export function Body({ children, style, muted, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[type.body, muted && { color: colors.textMuted }, style]}>{children}</Text>;
}
export function Caption({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.caption, style]}>{children}</Text>;
}

/** Logotipo tipográfico FARRACH / PERFORMANCE */
export function Wordmark({ size = 'md', subtitle }: { size?: 'sm' | 'md' | 'lg'; subtitle?: string }) {
  const f = size === 'lg' ? 44 : size === 'md' ? 26 : 16;
  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`FARRACH PERFORMANCE${subtitle ? ' ' + subtitle : ''}`}>
      <Text style={{ color: colors.white, fontSize: f, fontWeight: '900', letterSpacing: f * 0.28 }}>FARRACH</Text>
      <Text style={{ color: colors.gold, fontSize: f * 0.42, fontWeight: '700', letterSpacing: f * 0.32, marginTop: 2 }}>PERFORMANCE</Text>
      {subtitle ? <Text style={[type.caption, { marginTop: spacing.sm, letterSpacing: 3 }]}>{subtitle}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Botones y controles                                                  */
/* ------------------------------------------------------------------ */
type BtnVariant = 'primary' | 'outline' | 'ghost' | 'danger';
export function Button({
  title, onPress, variant = 'primary', loading, disabled, icon, style, small,
}: {
  title: string; onPress?: () => void | Promise<void>; variant?: BtnVariant; loading?: boolean; disabled?: boolean;
  icon?: ReactNode; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const isLoading = loading || busy;
  const off = disabled || isLoading;
  const handle = async () => {
    if (!onPress || off) return;
    const r = onPress();
    if (r && typeof (r as Promise<void>).then === 'function') {
      setBusy(true);
      try { await r; } finally { setBusy(false); }
    }
  };
  const bg = variant === 'primary' ? colors.gold : variant === 'danger' ? 'transparent' : 'transparent';
  const fg = variant === 'primary' ? colors.black : variant === 'danger' ? colors.danger : colors.gold;
  const border = variant === 'outline' ? colors.gold : variant === 'danger' ? colors.danger : 'transparent';
  return (
    <Pressable
      onPress={handle}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: isLoading }}
      style={({ pressed }) => [
        styles.btn, small && styles.btnSmall,
        { backgroundColor: bg, borderColor: border, opacity: off ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {isLoading ? <ActivityIndicator color={fg} /> : (
        <Row gap={spacing.sm} style={{ justifyContent: 'center' }}>
          {icon}
          <Text style={[styles.btnText, small && { fontSize: 12 }, { color: fg }]}>{title}</Text>
        </Row>
      )}
    </Pressable>
  );
}

export function IconButton({ label, onPress, children, size = 56, filled }: {
  label: string; onPress: () => void; children: ReactNode; size?: number; filled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [{
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1.5, borderColor: colors.gold, backgroundColor: filled ? colors.gold : colors.card,
        opacity: pressed ? 0.8 : 1,
      }]}>
      {children}
    </Pressable>
  );
}

export function Chips<T extends string>({
  options, value, onChange, disabledValues = [],
}: { options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void; disabledValues?: T[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {options.map((o) => {
        const sel = o.value === value;
        const dis = disabledValues.includes(o.value);
        return (
          <Pressable key={o.value} onPress={() => !dis && onChange(o.value)} disabled={dis}
            accessibilityRole="radio" accessibilityState={{ selected: sel, disabled: dis }}
            style={[styles.chip, sel && styles.chipSel, dis && { opacity: 0.35 }]}>
            <Text style={[styles.chipText, sel && { color: colors.black }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <Pressable onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }}
      style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
      <View style={[styles.box, checked && { backgroundColor: colors.gold }]}>
        {checked ? <Text style={{ color: colors.black, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Formularios                                                          */
/* ------------------------------------------------------------------ */
export function Field({ label, error, hint, style, ...props }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={[type.caption, { marginBottom: 6 }]}>{label.toUpperCase()}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.gold}
        accessibilityLabel={label}
        {...props}
        onFocus={(e) => { setFocus(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); props.onBlur?.(e); }}
        style={[
          styles.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' },
          focus && { borderColor: colors.gold }, !!error && { borderColor: colors.danger }, style,
        ]}
      />
      {error ? <Text style={styles.err}>{error}</Text> : hint ? <Text style={[type.caption, { marginTop: 4, letterSpacing: 0.3 }]}>{hint}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Estados                                                              */
/* ------------------------------------------------------------------ */
export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.gold} size="large" />
      <Caption style={{ marginTop: spacing.md }}>{label}</Caption>
    </View>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string | null | undefined; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <View style={styles.errBanner} accessibilityRole="alert">
      <Text style={{ color: colors.white, flex: 1 }}>{message}</Text>
      {onRetry ? <Text onPress={onRetry} style={{ color: colors.gold, fontWeight: '700', marginLeft: spacing.md }}>REINTENTAR</Text> : null}
    </View>
  );
}

export function Notice({ children, tone = 'gold' }: { children: ReactNode; tone?: 'gold' | 'success' | 'danger' }) {
  const c = tone === 'gold' ? colors.gold : tone === 'success' ? colors.success : colors.danger;
  return (
    <View style={{ borderLeftWidth: 3, borderLeftColor: c, backgroundColor: colors.card, padding: spacing.md, borderRadius: radius.sm, marginVertical: spacing.sm }}>
      {typeof children === 'string' ? <Body>{children}</Body> : children}
    </View>
  );
}

export function Empty({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      <View style={{ width: 40, height: 2, backgroundColor: colors.gold, marginBottom: spacing.lg }} />
      <Heading style={{ textAlign: 'center' }}>{title}</Heading>
      {message ? <Body muted style={{ textAlign: 'center', marginTop: spacing.sm }}>{message}</Body> : null}
      {action ? <View style={{ marginTop: spacing.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Badge({ label, tone = 'gold' }: { label: string; tone?: 'gold' | 'muted' | 'success' | 'danger' | 'warning' }) {
  const c = { gold: colors.gold, muted: colors.textMuted, success: colors.success, danger: colors.danger, warning: colors.warning }[tone];
  return (
    <View style={{ borderWidth: 1, borderColor: c, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: c, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 }}>{label.toUpperCase()}</Text>
    </View>
  );
}

export function StatTile({ label, value, hint, onPress, highlight }: { label: string; value: string | number; hint?: string; onPress?: () => void; highlight?: boolean }) {
  return (
    <Card onPress={onPress} active={highlight} style={{ flex: 1, minWidth: '45%' }} accessibilityLabel={`${label}: ${value}`}>
      <Caption>{label.toUpperCase()}</Caption>
      <Text style={{ color: highlight ? colors.gold : colors.white, fontSize: 28, fontWeight: '800', marginTop: 6 }}>{value}</Text>
      {hint ? <Caption style={{ marginTop: 2, letterSpacing: 0.3 }}>{hint}</Caption> : null}
    </Card>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.md }}>
      <Label>{children}</Label>
      {action}
    </Row>
  );
}

export function ListItem({ title, subtitle, right, onPress, active }: { title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; active?: boolean }) {
  return (
    <Card onPress={onPress} active={active} style={{ marginBottom: spacing.sm }} accessibilityLabel={title}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: spacing.sm }}>
          <Heading>{title}</Heading>
          {subtitle ? <Body muted style={{ marginTop: 2, fontSize: 13 }}>{subtitle}</Body> : null}
        </View>
        {right ?? (onPress ? <Text style={{ color: colors.gold, fontSize: 20 }}>›</Text> : null)}
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.black },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  cardActive: { borderColor: colors.gold, backgroundColor: '#1A1712' },
  btn: { minHeight: 52, borderRadius: radius.sm, paddingHorizontal: spacing.xl, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  btnSmall: { minHeight: 38, paddingHorizontal: spacing.md },
  btnText: { fontSize: 14, fontWeight: '800', letterSpacing: 2 },
  chip: { borderWidth: 1, borderColor: colors.goldDim, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card },
  chipSel: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.white, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  box: { width: 22, height: 22, borderRadius: 4, borderWidth: 1.5, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.white, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 16 },
  err: { color: colors.danger, fontSize: 12, marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.black, padding: spacing.xl },
  errBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A1313', borderColor: colors.danger, borderWidth: 1, borderRadius: radius.sm, padding: spacing.md, marginVertical: spacing.sm },
});
