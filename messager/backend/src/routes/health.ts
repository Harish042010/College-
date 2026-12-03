import { Router } from 'express';
import { getPublicSupabaseKey, type BackendEnv } from '../utils/env.js';

export function createHealthRouter(env: BackendEnv) {
  const router = Router();

  router.get('/health', (_req, res) => {
    const hasPublicAuth = Boolean(env.SUPABASE_URL && getPublicSupabaseKey(env));
    const hasAdmin = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);

    res.status(200).json({
      status: 'ok',
      service: 'vesper-backend',
      supabaseAuthConfigured: hasPublicAuth,
      supabaseAdminConfigured: hasAdmin,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
