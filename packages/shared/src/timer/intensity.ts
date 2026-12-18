import type { IntensityLevel, IntensityPresets } from '../types';

export const INTENSITY_ORDER: IntensityLevel[] = ['suave', 'fuerte', 'extremo'];

export const DEFAULT_PRESETS: IntensityPresets = {
  suave: { work: 0.75, rest: 1.5 },
  fuerte: { work: 1, rest: 1 },
  extremo: { work: 1, rest: 0.66 },
};

/** Límites de seguridad: no se aplican multiplicadores fuera de estos rangos. */
const SAFE = { work: [0.5, 1.25], rest: [0.5, 2] } as const;
/** Descanso mínimo garantizado entre ejercicios (segundos), salvo que el entrenador programe 0. */
export const MIN_REST_S = 10;

export function allowedIntensities(max: IntensityLevel): IntensityLevel[] {
  return INTENSITY_ORDER.slice(0, INTENSITY_ORDER.indexOf(max) + 1);
}

function clamp(n: number, [lo, hi]: readonly [number, number]) {
  return Math.min(hi, Math.max(lo, n));
}

/** Ajusta trabajo y descanso según la intensidad elegida, dentro de rangos seguros. */
export function applyIntensity(
  workS: number,
  restS: number,
  level: IntensityLevel,
  presets: Partial<IntensityPresets> | null | undefined = DEFAULT_PRESETS,
): { workS: number; restS: number } {
  const p = presets?.[level] ?? DEFAULT_PRESETS[level];
  const w = clamp(Number.isFinite(Number(p.work)) ? Number(p.work) : 1, SAFE.work);
  const r = clamp(Number.isFinite(Number(p.rest)) ? Number(p.rest) : 1, SAFE.rest);
  const work = Math.max(5, Math.round(workS * w));
  const rest = restS === 0 ? 0 : Math.max(MIN_REST_S, Math.round(restS * r));
  return { workS: work, restS: rest };
}
