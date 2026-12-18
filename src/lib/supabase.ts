import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    if (
      normalizedPath === '/rest/v1' ||
      normalizedPath.startsWith('/rest/v1/') ||
      normalizedPath === '/auth/v1' ||
      normalizedPath.startsWith('/auth/v1/')
    ) {
      return parsed.origin;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL ?? '');
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isValidHttpUrl(value: string): boolean {
  if (!value || value.includes('your-project-ref')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured: boolean =
  isValidHttpUrl(supabaseUrl) &&
  rawAnonKey.length > 0 &&
  rawAnonKey !== 'your-supabase-anon-key';

export const supabasePublicConfig: { url: string; anonKey: string } | null =
  isSupabaseConfigured ? { url: supabaseUrl, anonKey: rawAnonKey } : null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  return supabase;
}
