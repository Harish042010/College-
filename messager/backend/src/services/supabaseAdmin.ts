import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getPublicSupabaseKey, type BackendEnv } from '../utils/env.js';

export function createSupabaseAdmin(env: BackendEnv): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createUserSupabaseClient(
  env: BackendEnv,
  accessToken: string,
): SupabaseClient | null {
  const publicKey = getPublicSupabaseKey(env);
  if (!env.SUPABASE_URL || !publicKey) {
    return null;
  }

  return createClient(env.SUPABASE_URL, publicKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
