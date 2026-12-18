/** ₡2.000 — formato de colones costarricenses (separador de miles con punto). */
export function formatCRC(amount: number): string {
  const n = Math.round(amount);
  const sign = n < 0 ? '-' : '';
  const digits = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}₡${digits}`;
}

/** 75 -> "1:15" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.round(totalSeconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

const TZ = 'America/Costa_Rica';
export function formatDate(iso: string | Date, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return d.toLocaleDateString('es-CR', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', ...opts });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return d.toLocaleString('es-CR', {
      timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return d.toISOString().replace('T', ' ').slice(0, 16);
  }
}
export function formatTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return d.toLocaleTimeString('es-CR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

/** Fecha local de Costa Rica (UTC-6, sin horario de verano) como YYYY-MM-DD. */
export function todayCR(now: Date = new Date()): string {
  const local = new Date(now.getTime() - 6 * 3600_000);
  return local.toISOString().slice(0, 10);
}
