import type { AssignmentWithTemplate, IntensityLevel, IntensityPresets } from '../types';
import { buildSegments, type TimerPlan } from './engine';
import { applyIntensity } from './intensity';

/**
 * Construye el plan del cronómetro a partir de la rutina asignada.
 * Prioridad: ajuste individual de la asignación > ejercicio de la rutina > rutina.
 */
export function planFromAssignment(
  a: AssignmentWithTemplate,
  intensity: IntensityLevel = 'fuerte',
  presets?: Partial<IntensityPresets> | null,
): TimerPlan {
  const t = a.template;
  const baseWork = a.work_s ?? t.work_s;
  const baseRest = a.rest_s ?? t.rest_s;
  const g = applyIntensity(baseWork, baseRest, intensity, presets);
  return {
    prepS: t.prep_s,
    workS: g.workS,
    restS: g.restS,
    cycles: a.cycles ?? t.cycles,
    exercises: t.exercises.map((x) => {
      // Si la asignación fija un tiempo general, prevalece sobre el del ejercicio
      const w = a.work_s ?? x.duration_s ?? t.work_s;
      const r = a.rest_s ?? x.rest_s ?? t.rest_s;
      const adj = applyIntensity(w, r, intensity, presets);
      return { name: x.exercise.name.toUpperCase(), workS: adj.workS, restS: adj.restS };
    }),
  };
}

export function planDurationS(plan: TimerPlan): number {
  return buildSegments(plan).reduce((s, x) => s + x.durationMs, 0) / 1000;
}
