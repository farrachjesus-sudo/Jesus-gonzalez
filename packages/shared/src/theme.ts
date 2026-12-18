/** Identidad visual oficial de FARRACH PERFORMANCE. */
export const colors = {
  black: '#080808',
  gold: '#C9A66B',
  goldDim: 'rgba(201,166,107,0.35)',
  goldFaint: 'rgba(201,166,107,0.12)',
  white: '#FFFFFF',
  card: '#171717',
  cardAlt: '#1F1F1F',
  border: '#2A2A2A',
  textMuted: '#A3A3A3',
  textFaint: '#6B6B6B',
  danger: '#E5484D',
  success: '#46A758',
  warning: '#E2A336',
  overlay: 'rgba(8,8,8,0.72)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const type = {
  display: { fontSize: 34, fontWeight: '800' as const, letterSpacing: 6, color: colors.white },
  title: { fontSize: 22, fontWeight: '800' as const, letterSpacing: 1.5, color: colors.white },
  heading: { fontSize: 16, fontWeight: '700' as const, letterSpacing: 1.2, color: colors.white },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.white, lineHeight: 21 },
  caption: { fontSize: 12, fontWeight: '600' as const, letterSpacing: 1.4, color: colors.textMuted },
  label: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 2, color: colors.gold },
};

export const brand = {
  name: 'FARRACH PERFORMANCE',
  slogan: 'STRENGTH · CONTROL · PERFORMANCE',
  pillars: 'TÉCNICA · FORTALEZA · SEGURIDAD',
  motto: 'Un coach que te entiende, te cuida y te ayuda a alcanzar tu máximo potencial.',
  messages: [
    'ENTRENA CON PROPÓSITO.',
    'TÉCNICA ANTES QUE INTENSIDAD.',
    'FUERZA, CONTROL Y RENDIMIENTO.',
    'TU PROGRESO. NUESTRA METODOLOGÍA.',
  ],
} as const;
