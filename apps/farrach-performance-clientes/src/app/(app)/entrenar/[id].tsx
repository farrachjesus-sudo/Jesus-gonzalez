import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import {
  Body, Button, Caption, Card, Chips, CircularTimer, ErrorBanner, Field, Heading, Icon, IconButton, Label, Loading,
  Row, Spacer, Title, colors, createTimer, cyclesCompleted, finish as finishTimer, formatClock, formatDuration,
  intensityLabel, parseDecimal, pause as pauseTimer, planFromAssignment, progress as timerProgress, remainingMs,
  reset as resetTimer, resume as resumeTimer, skip as skipTimer, spacing, start as startTimer, tick, totalCycles,
  useLoader, type AssignmentWithTemplate, type IntensityLevel, type TimerEvent, type TimerState,
} from '@farrach/shared';
import { useApi } from '@/lib/useApi';
import { useClient } from '@/lib/clientContext';
import { useMusic } from '@/lib/music';
import { ExerciseCard } from '@/components/ExerciseCard';

const PHASE_LABEL = { prep: 'PREPARADO', work: 'TRABAJO', rest: 'DESCANSO' } as const;

export default function Entrenar() {
  useKeepAwake(); // la pantalla no se apaga durante el entrenamiento
  const { id, session, intensity: intensityParam } = useLocalSearchParams<{ id: string; session: string; intensity: IntensityLevel }>();
  const intensity: IntensityLevel = intensityParam ?? 'fuerte';
  const api = useApi();
  const { settings } = useClient();
  const music = useMusic();
  const a = useLoader(() => api.assignment(id), [id]);

  const plan = useMemo(() => (a.data ? planFromAssignment(a.data, intensity, settings?.intensity_presets) : null), [a.data, intensity, settings]);
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [saved, setSaved] = useState(false);
  const timerRef = useRef<TimerState | null>(null);
  timerRef.current = timer;
  const lastBeep = useRef<number>(-1);

  useEffect(() => { if (plan && !timer) setTimer(createTimer(plan)); }, [plan, timer]);

  // ---- Sonidos y vibración según los eventos del motor
  const handleEvents = useCallback((events: TimerEvent[]) => {
    for (const ev of events) {
      if (ev.type === 'finished') {
        music.cue('fin');
        music.play('finalizacion');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        music.cue('largo');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        if (ev.to.kind === 'work' && ev.from.kind === 'prep') music.play('entrenamiento');
      }
    }
  }, [music]);

  // ---- Bucle de actualización (4 veces por segundo)
  useEffect(() => {
    if (timer?.status !== 'running') return;
    const h = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const cur = timerRef.current;
      if (!cur) return;
      const r = tick(cur, t);
      if (r.state !== cur) { setTimer(r.state); handleEvents(r.events); }
      // Cuenta atrás audible en los últimos 3 segundos
      const left = Math.ceil(remainingMs(r.state, t) / 1000);
      const key = r.state.index * 1000 + left;
      if (left > 0 && left <= 3 && lastBeep.current !== key) {
        lastBeep.current = key;
        music.cue('corto');
      }
    }, 250);
    return () => clearInterval(h);
  }, [timer?.status, handleEvents, music]);

  // ---- Interrupciones de Android: llamada, pantalla apagada, cambio de app → pausa automática
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      const cur = timerRef.current;
      if (st !== 'active' && cur?.status === 'running') {
        setTimer(pauseTimer(cur, Date.now()));
        music.pause();
      }
    });
    return () => sub.remove();
  }, [music]);

  const leave = useCallback(() => {
    const cur = timerRef.current;
    if (!cur || cur.status === 'idle' || saved) { music.stop(); router.back(); return true; }
    if (cur.status === 'finished') return true; // debe guardar o descartar desde el resumen
    Alert.alert('Salir del entrenamiento', 'El entrenamiento se registrará como no completado.', [
      { text: 'Continuar entrenando', style: 'cancel' },
      {
        text: 'Salir', style: 'destructive', onPress: async () => {
          const t = finishTimer(cur, Date.now()).state;
          music.stop();
          try { await api.finishSession(session, 'abandonada', t.completedMs / 1000, cyclesCompleted(t)); } catch { /* sin conexión: queda en curso */ }
          router.back();
        },
      },
    ]);
    return true;
  }, [api, music, saved, session]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', leave);
    return () => sub.remove();
  }, [leave]);

  useEffect(() => () => music.stop(), [music]);

  if (a.loading || !timer || !plan) return <Loading label="Preparando tu entrenamiento…" />;
  if (!a.data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.black, padding: spacing.lg }}><ErrorBanner message={a.error} /></SafeAreaView>;

  const r = a.data;
  const seg = timer.segments[timer.index];
  const exIndex = seg?.exerciseIndex ?? 0;
  const phase = timer.status === 'finished' ? 'done' : timer.status === 'idle' ? 'idle' : seg.kind;
  const nextName = seg?.kind === 'work'
    ? (seg.nextExerciseIndex !== null ? plan.exercises[seg.nextExerciseIndex]?.name : null)
    : plan.exercises[exIndex]?.name;
  const label = timer.status === 'finished' ? 'COMPLETADO' : timer.status === 'paused' ? 'PAUSADO' : timer.status === 'idle' ? 'PREPARADO' : PHASE_LABEL[seg.kind];

  const onPrimary = () => {
    const t = Date.now();
    setNow(t);
    if (timer.status === 'idle') {
      setTimer(startTimer(timer, t));
      music.play(plan.prepS > 0 ? 'preparacion' : 'entrenamiento');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } else if (timer.status === 'running') {
      setTimer(pauseTimer(timer, t)); music.pause();
    } else if (timer.status === 'paused') {
      setTimer(resumeTimer(timer, t)); music.resume();
    }
  };
  const onReset = () => Alert.alert('Reiniciar', '¿Reiniciar el cronómetro desde el principio?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Reiniciar', onPress: () => { setTimer(resetTimer(timer)); music.stop(); } },
  ]);
  const onSkip = () => { const res = skipTimer(timer, Date.now()); setTimer(res.state); handleEvents(res.events); };
  const onFinish = () => Alert.alert('Finalizar', '¿Terminar el entrenamiento ahora?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Finalizar', onPress: () => { const res = finishTimer(timer, Date.now()); setTimer(res.state); handleEvents(res.events); } },
  ]);

  if (timer.status === 'finished') {
    return <Summary timer={timer} assignment={r} sessionId={session} intensity={intensity} onSaved={() => { setSaved(true); music.stop(); router.replace('/'); }} />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
        <IconButton label="Salir" onPress={leave} size={40}><Icon name="close" size={18} /></IconButton>
        <View style={{ alignItems: 'center' }}>
          <Label>{r.template.name.toUpperCase()}</Label>
          <Caption style={{ marginTop: 2 }}>INTENSIDAD {intensityLabel[intensity]}</Caption>
        </View>
        <IconButton label={music.prefs.enabled ? 'Desactivar música' : 'Activar música'} size={40}
          onPress={() => {
            const enabled = !music.prefs.enabled;
            music.setPrefs({ enabled });
            if (enabled && timer.status === 'running') music.play(seg.kind === 'prep' ? 'preparacion' : 'entrenamiento');
          }}>
          <Icon name={music.prefs.enabled ? 'music' : 'mute'} size={18} />
        </IconButton>
      </Row>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2 }}>
        <View style={{ alignItems: 'center' }}>
          <CircularTimer
            phase={phase}
            progress={timerProgress(timer, now)}
            phaseLabel={label}
            time={formatClock(remainingMs(timer, now) / 1000)}
            cycleLabel={`CICLO ${seg.cycle} DE ${totalCycles(timer)}`}
            exercise={plan.exercises[exIndex]?.name ?? ''}
          />
          <Spacer h={6} />
          <Body muted>{nextName ? `Siguiente: ${nextName}` : 'Último ejercicio'}</Body>
          <Spacer h={spacing.lg} />
          <Row gap={spacing.lg}>
            <IconButton label="Reiniciar" onPress={onReset}><Icon name="reset" /></IconButton>
            <IconButton label={timer.status === 'running' ? 'Pausar' : timer.status === 'paused' ? 'Continuar' : 'Iniciar'} onPress={onPrimary} size={76} filled>
              <Icon name={timer.status === 'running' ? 'pause' : 'play'} color={colors.black} size={30} />
            </IconButton>
            {r.template.allow_skip
              ? <IconButton label="Saltar ejercicio" onPress={onSkip}><Icon name="skip" /></IconButton>
              : <IconButton label="Finalizar" onPress={onFinish}><Icon name="stop" /></IconButton>}
          </Row>
          {r.template.allow_skip ? <><Spacer h={12} /><Button small variant="ghost" title="FINALIZAR" onPress={onFinish} /></> : null}
          <Caption style={{ marginTop: 6 }}>
            {timer.status === 'idle' ? 'PULSA INICIAR' : timer.status === 'paused' ? 'PULSA CONTINUAR' : ''}
          </Caption>
        </View>
        <Spacer h={spacing.lg} />
        {r.template.exercises.map((x, i) => (
          <ExerciseCard key={x.id} item={x} index={i} seconds={plan.exercises[i]?.workS} active={i === exIndex && timer.status !== 'idle'} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ---------------------------------------------------------------- */
/* Pantalla de finalización y registro de resultados                  */
/* ---------------------------------------------------------------- */
function Summary({ timer, assignment, sessionId, intensity, onSaved }: {
  timer: TimerState; assignment: AssignmentWithTemplate;
  sessionId: string; intensity: IntensityLevel; onSaved: () => void;
}) {
  const api = useApi();
  const [rpe, setRpe] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [results, setResults] = useState<Record<string, { reps: string; weight: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const cycles = cyclesCompleted(timer);
  const status = timer.endedEarly ? 'abandonada' : 'completada';
  const loadable = assignment.template.exercises.filter((x) => x.reps || x.weight_kg || x.sets || assignment.template.category === 'fuerza');

  const save = async () => {
    setError(null);
    const rows = [];
    for (const x of loadable) {
      const v = results[x.id];
      if (!v || (!v.reps && !v.weight)) continue;
      const reps = v.reps ? Number(v.reps) : null;
      const weight = v.weight ? parseDecimal(v.weight) : null;
      if ((reps !== null && (!Number.isInteger(reps) || reps < 0 || reps > 500)) || (weight !== null && (Number.isNaN(weight) || weight < 0 || weight > 500))) {
        setError(`Revisa los valores de ${x.exercise.name}.`); return;
      }
      rows.push({ exercise_id: x.exercise_id, set_number: 1, reps, weight_kg: weight, duration_s: x.duration_s });
    }
    try {
      await api.saveResults(sessionId, rows);
      await api.finishSession(sessionId, status, timer.completedMs / 1000, cycles, rpe ? Number(rpe) : null, notes.trim() || null);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2 }} keyboardShouldPersistTaps="handled">
        <Spacer h={spacing.xl} />
        <Label style={{ textAlign: 'center' }}>{timer.endedEarly ? 'ENTRENAMIENTO FINALIZADO' : 'ENTRENAMIENTO COMPLETADO'}</Label>
        <Spacer h={8} />
        <Title style={{ textAlign: 'center', fontSize: 28 }}>{timer.endedEarly ? 'BUEN TRABAJO' : '¡OBJETIVO CUMPLIDO!'}</Title>
        <Spacer h={spacing.lg} />
        <Row style={{ justifyContent: 'space-around' }}>
          <Stat label="TIEMPO ACTIVO" value={formatDuration(timer.completedMs / 1000)} />
          <Stat label="CICLOS" value={`${cycles}/${totalCycles(timer)}`} />
          <Stat label="INTENSIDAD" value={intensityLabel[intensity]} />
        </Row>
        <Spacer h={spacing.xl} />
        <Caption>¿CÓMO DE EXIGENTE FUE? (ESFUERZO PERCIBIDO 1-10)</Caption>
        <Spacer h={8} />
        <Chips value={rpe} onChange={setRpe} options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
        {loadable.length ? (
          <>
            <Spacer h={spacing.xl} />
            <Caption>REGISTRA TUS CARGAS Y REPETICIONES (OPCIONAL)</Caption>
            <Spacer h={8} />
            {loadable.map((x) => (
              <Card key={x.id} style={{ marginBottom: spacing.sm }}>
                <Heading>{x.exercise.name}</Heading>
                <Row gap={spacing.md} style={{ marginTop: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Field label="Repeticiones" keyboardType="number-pad" value={results[x.id]?.reps ?? ''} placeholder={x.reps ? String(x.reps) : ''}
                      onChangeText={(t) => setResults((o) => ({ ...o, [x.id]: { reps: t, weight: o[x.id]?.weight ?? '' } }))} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Peso (kg)" keyboardType="decimal-pad" value={results[x.id]?.weight ?? ''} placeholder={x.weight_kg ? String(x.weight_kg) : ''}
                      onChangeText={(t) => setResults((o) => ({ ...o, [x.id]: { weight: t, reps: o[x.id]?.reps ?? '' } }))} />
                  </View>
                </Row>
              </Card>
            ))}
          </>
        ) : null}
        <Spacer h={spacing.lg} />
        <Field label="Notas para tu entrenador" value={notes} onChangeText={setNotes} multiline maxLength={1000} />
        <ErrorBanner message={error} />
        <Button title="GUARDAR ENTRENAMIENTO" onPress={save} />
        <Spacer h={spacing.md} />
        <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 12 }}>TU PROGRESO. NUESTRA METODOLOGÍA.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Caption>{label}</Caption>
      <Text style={{ color: colors.gold, fontSize: 22, fontWeight: '800', marginTop: 4 }}>{value}</Text>
    </View>
  );
}
