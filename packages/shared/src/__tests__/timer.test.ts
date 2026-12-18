import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSegments, createTimer, cyclesCompleted, finish, pause, progress, remainingMs, reset, resume, skip,
  start, tick, totalCycles, type TimerPlan,
} from '../timer/engine.ts';
import { applyIntensity, allowedIntensities } from '../timer/intensity.ts';
import { formatCRC, formatClock } from '../format.ts';
import { validateRegistration } from '../validation.ts';

const plan: TimerPlan = {
  prepS: 10, workS: 60, restS: 30, cycles: 3,
  exercises: [{ name: 'JAB-CROSS' }, { name: 'SENTADILLAS' }],
};
const S = 1000;

test('segmentos: preparación, trabajo y descanso sin descanso final', () => {
  const segs = buildSegments(plan);
  // prep + 3 ciclos × 2 ejercicios × (trabajo + descanso) − último descanso
  assert.equal(segs.length, 1 + 3 * 2 * 2 - 1);
  assert.equal(segs[0].kind, 'prep');
  assert.equal(segs[1].kind, 'work');
  assert.equal(segs[1].durationMs, 60 * S);
  assert.equal(segs[2].kind, 'rest');
  assert.equal(segs[2].durationMs, 30 * S);
  assert.equal(segs.at(-1)!.kind, 'work');
  assert.equal(segs.at(-1)!.cycle, 3);
  assert.equal(segs.at(-1)!.nextExerciseIndex, null);
  // El descanso tras el último ejercicio del ciclo 1 anuncia el ciclo 2
  assert.equal(segs[4].kind, 'rest');
  assert.equal(segs[4].cycle, 2);
  assert.equal(segs[4].exerciseIndex, 0);
});

test('cuenta atrás y paso a descanso y al siguiente ejercicio', () => {
  let t = start(createTimer(plan), 0);
  assert.equal(remainingMs(t, 0), 10 * S); // PREPARADO
  let r = tick(t, 10 * S);
  assert.equal(r.events.length, 1);
  assert.equal(r.state.segments[r.state.index].kind, 'work');
  assert.equal(remainingMs(r.state, 10 * S), 60 * S);
  r = tick(r.state, 70 * S);
  assert.equal(r.state.segments[r.state.index].kind, 'rest');
  r = tick(r.state, 100 * S);
  const seg = r.state.segments[r.state.index];
  assert.equal(seg.kind, 'work');
  assert.equal(seg.exerciseIndex, 1);
  assert.ok(Math.abs(progress(r.state, 130 * S) - 0.5) < 1e-9);
});

test('pausa y continuación conservan el tiempo restante', () => {
  let t = start(createTimer(plan), 0);
  t = tick(t, 10 * S).state;
  t = pause(t, 25 * S);
  assert.equal(t.status, 'paused');
  assert.equal(remainingMs(t, 25 * S), 45 * S);
  assert.equal(remainingMs(t, 500 * S), 45 * S, 'en pausa no corre el tiempo');
  t = resume(t, 500 * S);
  assert.equal(remainingMs(t, 510 * S), 35 * S);
});

test('en segundo plano avanza varios segmentos de golpe y termina', () => {
  const t = start(createTimer(plan), 0);
  const total = 10 + 6 * 60 + 5 * 30;
  const r = tick(t, (total + 5) * S);
  assert.equal(r.state.status, 'finished');
  assert.equal(r.events.at(-1)!.type, 'finished');
  assert.equal(cyclesCompleted(r.state), 3);
  assert.equal(totalCycles(r.state), 3);
  assert.equal(r.state.completedMs, (6 * 60 + 5 * 30) * S);
});

test('los ciclos avanzan correctamente', () => {
  let t = start(createTimer(plan), 0);
  t = tick(t, (10 + 60 + 30 + 60 + 1) * S).state; // dentro del descanso hacia el ciclo 2
  assert.equal(t.segments[t.index].kind, 'rest');
  assert.equal(t.segments[t.index].cycle, 2);
  assert.equal(cyclesCompleted(t), 1);
});

test('saltar ejercicio va al siguiente trabajo', () => {
  let t = start(createTimer(plan), 0);
  t = tick(t, 15 * S).state; // 5 s de trabajo
  const r = skip(t, 15 * S);
  const seg = r.state.segments[r.state.index];
  assert.equal(seg.kind, 'work');
  assert.equal(seg.exerciseIndex, 1);
  assert.equal(r.state.completedMs, 5 * S);
});

test('finalizar antes de tiempo marca endedEarly', () => {
  let t = start(createTimer(plan), 0);
  t = tick(t, 40 * S).state;
  const r = finish(t, 40 * S);
  assert.equal(r.state.status, 'finished');
  assert.equal(r.state.endedEarly, true);
  assert.equal(r.state.completedMs, 30 * S);
  assert.equal(cyclesCompleted(r.state), 0);
});

test('reiniciar vuelve al estado inicial', () => {
  let t = start(createTimer(plan), 0);
  t = tick(t, 200 * S).state;
  t = reset(t);
  assert.equal(t.status, 'idle');
  assert.equal(t.index, 0);
  assert.equal(remainingMs(t, 999 * S), 10 * S);
});

test('intensidades seguras', () => {
  assert.deepEqual(applyIntensity(60, 30, 'fuerte'), { workS: 60, restS: 30 });
  assert.deepEqual(applyIntensity(60, 30, 'suave'), { workS: 45, restS: 45 });
  assert.deepEqual(applyIntensity(60, 30, 'extremo'), { workS: 60, restS: 20 });
  // Un preset abusivo se limita
  assert.deepEqual(applyIntensity(60, 30, 'extremo', { extremo: { work: 5, rest: 0 } }), { workS: 75, restS: 15 });
  // El descanso nunca baja de 10 s salvo que el entrenador programe 0
  assert.equal(applyIntensity(60, 12, 'extremo').restS, 10);
  assert.equal(applyIntensity(60, 0, 'extremo').restS, 0);
  assert.deepEqual(allowedIntensities('fuerte'), ['suave', 'fuerte']);
});

test('formato de colones e inscripción ₡2.000', () => {
  assert.equal(formatCRC(2000), '₡2.000');
  assert.equal(formatCRC(1250000), '₡1.250.000');
  assert.equal(formatClock(60), '1:00');
  assert.equal(formatClock(5.2), '0:06');
});

test('validación del formulario de inscripción', () => {
  const ok = {
    fullName: 'Ana Mora', email: 'ana@correo.cr', phone: '8888-8888', password: 'segura123',
    age: '28', goal: 'Fuerza', experience: '', modality: 'grupal' as const, consent: true,
  };
  assert.deepEqual(validateRegistration(ok), {});
  const bad = validateRegistration({ ...ok, consent: false, email: 'x', age: '8', password: 'corta' });
  assert.ok(bad.consent && bad.email && bad.age && bad.password);
});
