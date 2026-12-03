import type { NextFunction, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createUserSupabaseClient } from '../services/supabaseAdmin.js';
import type { AuthenticatedRequest } from '../types/index.js';
import type { BackendEnv } from '../utils/env.js';

export function createRequireAuth(
  env: BackendEnv,
  adminClient: SupabaseClient | null,
) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
      return;
    }

    const userClient = createUserSupabaseClient(env, token);
    const verifier = userClient ?? adminClient;
    if (!verifier) {
      res.status(503).json({
        error: 'Supabase backend credentials are not configured.',
        code: 'SERVICE_UNAVAILABLE',
      });
      return;
    }

    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired session.', code: 'UNAUTHORIZED' });
      return;
    }

    req.authUser = data.user;
    req.userClient = userClient ?? adminClient ?? undefined;
    next();
  };
}
