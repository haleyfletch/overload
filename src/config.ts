/**
 * Build-time configuration. Expo inlines EXPO_PUBLIC_* variables when the app is built.
 * On GitHub these come from the repository's Actions variables (see docs/ACCOUNTS.md).
 * The Supabase URL and publishable (anon) key are meant to be public; data is protected
 * by row-level security, not by keeping these secret.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Accounts are on when the app was built with a Supabase project configured. */
export const ACCOUNTS_ENABLED = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

/** Test-only escape hatch: `localStorage['overload:localMode'] = '1'` keeps data on the device (used by the CI smoke test). */
export function forcedLocalMode(): boolean {
  try {
    return (globalThis as { localStorage?: { getItem(k: string): string | null } }).localStorage?.getItem('overload:localMode') === '1';
  } catch {
    return false;
  }
}
