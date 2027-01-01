import { createClient } from '@supabase/supabase-js';

const hasViteEnv = typeof import.meta !== 'undefined' && Boolean(import.meta.env);

const supabaseUrl = (
  (hasViteEnv
    ? import.meta.env.VITE_SUPABASE_URL
    : globalThis.process?.env?.VITE_SUPABASE_URL) || ''
).trim();

const supabasePublishableKey = (
  (hasViteEnv
    ? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    : globalThis.process?.env?.VITE_SUPABASE_PUBLISHABLE_KEY) || ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);

/**
 * Shared Supabase client configured via Vite environment variables:
 * - VITE_SUPABASE_URL
 * - VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * Safely resolves to `null` when env vars are missing so every data consumer
 * gracefully falls back to local config data without crashing.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

export default supabase;
