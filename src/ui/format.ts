export const mmss = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const duration = (ms: number): string => {
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`;
};

export const shortDate = (t: number): string =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export const monthLabel = (t: number): string =>
  new Date(t).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export const longDateTime = (t: number): string =>
  new Date(t).toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function defaultWorkoutName(now = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Morning workout' : h < 17 ? 'Afternoon workout' : 'Evening workout';
}

/** Parse a number typed by the user ("102,5" works too). Empty -> null. */
export function parseNum(text: string, integer = false): number | null {
  const t = text.replace(',', '.').trim();
  if (t === '') return null;
  const n = integer ? parseInt(t, 10) : parseFloat(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
