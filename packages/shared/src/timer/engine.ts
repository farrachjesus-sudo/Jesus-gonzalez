/**
 * Motor del cronómetro circular de FARRACH PERFORMANCE.
 *
 * Es una máquina de estados pura (sin React) basada en marcas de tiempo:
 * el tiempo restante se calcula con el reloj real, de modo que si Android
 * suspende la app, la pantalla se apaga o llega una llamada, al volver el
 * cronómetro está exactamente donde debe estar (o se ha pausado si así se
 * decidió al perder el foco).
 */

export type SegmentKind = 'prep' | 'work' | 'rest';

export type TimerExercise = {
  /** Nombre visible: "JAB-CROSS" */
  name: string;
  /** Segundos de trabajo de este ejercicio (si falta, se usa workS) */
  workS?: number | null;
  /** Descanso tras este ejercicio (si falta, se usa restS) */
  restS?: number | null;
};

export type TimerPlan = {
  prepS: number;
  workS: number;
  restS: number;
  cycles: number;
  exercises: TimerExercise[];
};

export type Segment = {
  kind: SegmentKind;
  durationMs: number;
  cycle: number; // 1..cycles
  exerciseIndex: number; // ejercicio actual (en descanso: el que viene)
  nextExerciseIndex: number | null; // el siguiente tras este segmento de trabajo
};

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export type TimerState = {
  status: TimerStatus;
  segments: Segment[];
  index: number;
  /** Marca (ms) en la que empezó a correr el tramo actual desde la última reanudación */
  runningSince: number | null;
  /** ms ya consumidos del segmento actual antes de la última pausa */
  consumedMs: number;
  /** ms de entrenamiento activo acumulados en segmentos ya terminados */
  completedMs: number;
  startedAt: number | null;
  finishedAt: number | null;
  /** true si el usuario finalizó antes de completar el plan */
  endedEarly: boolean;
};

export type TimerEvent =
  | { type: 'segment'; from: Segment; to: Segment }
  | { type: 'finished' };

const clampInt = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

export function buildSegments(plan: TimerPlan): Segment[] {
  const cycles = clampInt(plan.cycles, 1, 30);
  const exercises = plan.exercises.length > 0 ? plan.exercises : [{ name: 'TRABAJO' }];
  const segs: Segment[] = [];
  if (plan.prepS > 0) {
    segs.push({ kind: 'prep', durationMs: clampInt(plan.prepS, 1, 120) * 1000, cycle: 1, exerciseIndex: 0, nextExerciseIndex: 0 });
  }
  for (let c = 1; c <= cycles; c++) {
    exercises.forEach((ex, i) => {
      const isLast = c === cycles && i === exercises.length - 1;
      const nextIdx = isLast ? null : (i + 1) % exercises.length;
      const work = clampInt(ex.workS ?? plan.workS, 5, 900);
      segs.push({ kind: 'work', durationMs: work * 1000, cycle: c, exerciseIndex: i, nextExerciseIndex: nextIdx });
      const rest = clampInt(ex.restS ?? plan.restS, 0, 600);
      if (!isLast && rest > 0) {
        const nextCycle = i === exercises.length - 1 ? c + 1 : c;
        segs.push({ kind: 'rest', durationMs: rest * 1000, cycle: nextCycle, exerciseIndex: nextIdx!, nextExerciseIndex: nextIdx });
      }
    });
  }
  return segs;
}

export function createTimer(plan: TimerPlan): TimerState {
  return {
    status: 'idle', segments: buildSegments(plan), index: 0, runningSince: null,
    consumedMs: 0, completedMs: 0, startedAt: null, finishedAt: null, endedEarly: false,
  };
}

export function elapsedInSegment(s: TimerState, now: number): number {
  return s.consumedMs + (s.status === 'running' && s.runningSince !== null ? now - s.runningSince : 0);
}

export function remainingMs(s: TimerState, now: number): number {
  const seg = s.segments[s.index];
  if (!seg || s.status === 'finished') return 0;
  return Math.max(0, seg.durationMs - elapsedInSegment(s, now));
}

/** Fracción completada del segmento actual (0..1) para el anillo. */
export function progress(s: TimerState, now: number): number {
  const seg = s.segments[s.index];
  if (!seg) return 1;
  if (s.status === 'finished') return 1;
  return Math.min(1, elapsedInSegment(s, now) / seg.durationMs);
}

export function start(s: TimerState, now: number): TimerState {
  if (s.status !== 'idle') return s;
  return { ...s, status: 'running', runningSince: now, startedAt: now };
}

export function pause(s: TimerState, now: number): TimerState {
  if (s.status !== 'running') return s;
  const advanced = tick(s, now).state;
  if (advanced.status !== 'running') return advanced;
  return { ...advanced, status: 'paused', consumedMs: elapsedInSegment(advanced, now), runningSince: null };
}

export function resume(s: TimerState, now: number): TimerState {
  if (s.status !== 'paused') return s;
  return { ...s, status: 'running', runningSince: now };
}

export function reset(s: TimerState): TimerState {
  return {
    ...s, status: 'idle', index: 0, runningSince: null, consumedMs: 0, completedMs: 0,
    startedAt: null, finishedAt: null, endedEarly: false,
  };
}

/**
 * Avanza el cronómetro hasta `now`. Puede cruzar varios segmentos si la app
 * estuvo en segundo plano. Devuelve los eventos para avisos sonoros.
 */
export function tick(s: TimerState, now: number): { state: TimerState; events: TimerEvent[] } {
  if (s.status !== 'running' || s.runningSince === null) return { state: s, events: [] };
  const events: TimerEvent[] = [];
  let index = s.index;
  let completedMs = s.completedMs;
  let segStart = s.runningSince - s.consumedMs; // instante virtual de inicio del segmento
  while (index < s.segments.length) {
    const seg = s.segments[index];
    const end = segStart + seg.durationMs;
    if (now < end) break;
    if (seg.kind !== 'prep') completedMs += seg.durationMs;
    const next = s.segments[index + 1];
    if (!next) {
      events.push({ type: 'finished' });
      return {
        state: { ...s, status: 'finished', index, runningSince: null, consumedMs: seg.durationMs, completedMs, finishedAt: end },
        events,
      };
    }
    events.push({ type: 'segment', from: seg, to: next });
    index += 1;
    segStart = end;
  }
  if (index === s.index) return { state: s, events };
  return { state: { ...s, index, runningSince: segStart, consumedMs: 0, completedMs }, events };
}

/** Salta al siguiente ejercicio (siguiente segmento de trabajo). */
export function skip(s: TimerState, now: number): { state: TimerState; events: TimerEvent[] } {
  if (s.status === 'idle' || s.status === 'finished') return { state: s, events: [] };
  const cur = tick(s, now).state;
  if (cur.status === 'finished') return { state: cur, events: [{ type: 'finished' }] };
  const seg = cur.segments[cur.index];
  // Se contabiliza solo el tiempo realmente entrenado
  const done = seg.kind === 'work' ? Math.min(seg.durationMs, elapsedInSegment(cur, now)) : 0;
  let target = cur.index + 1;
  while (target < cur.segments.length && cur.segments[target].kind !== 'work') target++;
  if (target >= cur.segments.length) {
    return finish({ ...cur, completedMs: cur.completedMs + done }, now, false);
  }
  const to = cur.segments[target];
  return {
    state: {
      ...cur, index: target, consumedMs: 0, completedMs: cur.completedMs + done,
      runningSince: cur.status === 'running' ? now : null,
    },
    events: [{ type: 'segment', from: seg, to }],
  };
}

/** Finaliza manualmente. */
export function finish(s: TimerState, now: number, early = true): { state: TimerState; events: TimerEvent[] } {
  if (s.status === 'finished' || s.status === 'idle') return { state: s, events: [] };
  const cur = tick(s, now).state;
  if (cur.status === 'finished') return { state: cur, events: [{ type: 'finished' }] };
  const seg = cur.segments[cur.index];
  const extra = early && seg.kind === 'work' ? Math.min(seg.durationMs, elapsedInSegment(cur, now)) : 0;
  return {
    state: {
      ...cur, status: 'finished', runningSince: null, completedMs: cur.completedMs + extra,
      finishedAt: now, endedEarly: early,
    },
    events: [{ type: 'finished' }],
  };
}

/** Ciclos completados: todos los trabajos de ese ciclo terminados. */
export function cyclesCompleted(s: TimerState): number {
  const works = s.segments.filter((x) => x.kind === 'work');
  if (works.length === 0) return 0;
  const cycles = works[works.length - 1].cycle;
  const perCycle = works.length / cycles;
  const doneWorks = s.status === 'finished' && !s.endedEarly
    ? works.length
    : s.segments.slice(0, s.index).filter((x) => x.kind === 'work').length;
  return Math.floor(doneWorks / perCycle);
}

export function totalCycles(s: TimerState): number {
  const works = s.segments.filter((x) => x.kind === 'work');
  return works.length ? works[works.length - 1].cycle : 0;
}

export function totalPlannedMs(s: TimerState): number {
  return s.segments.reduce((a, x) => a + x.durationMs, 0);
}
