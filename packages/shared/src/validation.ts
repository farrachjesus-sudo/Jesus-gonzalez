export type RegistrationForm = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  age: string;
  goal: string;
  experience: string;
  modality: 'individual' | 'grupal' | 'mixta';
  consent: boolean;
};

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validatePassword(pw: string): string | undefined {
  if (pw.length < 8) return 'Mínimo 8 caracteres.';
  if (!/[A-Za-zÁÉÍÓÚáéíóúñÑ]/.test(pw) || !/\d/.test(pw)) return 'Incluye letras y números.';
  return undefined;
}

export function validateRegistration(f: RegistrationForm): FieldErrors<RegistrationForm> {
  const e: FieldErrors<RegistrationForm> = {};
  if (f.fullName.trim().length < 3) e.fullName = 'Escribe tu nombre completo.';
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Correo electrónico no válido.';
  const digits = f.phone.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) e.phone = 'Teléfono no válido (8 dígitos en Costa Rica).';
  const pw = validatePassword(f.password);
  if (pw) e.password = pw;
  const age = Number(f.age);
  if (!Number.isInteger(age) || age < 12 || age > 100) e.age = 'Edad entre 12 y 100 años.';
  if (f.goal.trim().length < 2) e.goal = 'Cuéntanos tu objetivo.';
  if (f.experience.length > 500) e.experience = 'Máximo 500 caracteres.';
  if (!f.consent) e.consent = 'Debes aceptar el tratamiento de tus datos personales.';
  return e;
}

export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}
