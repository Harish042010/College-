import { Router, type RequestHandler } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthenticatedRequest } from '../types/index.js';
import { deleteAccountSchema } from '../validators/account.js';
import { asyncHandler } from '../utils/http.js';
import { serviceUnavailable } from '../utils/errors.js';

export function createAccountRouter(
  requireAuth: RequestHandler,
  sensitiveLimiter: RequestHandler,
  adminClient: SupabaseClient | null,
) {
  const router = Router();

  router.delete(
    '/account',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = deleteAccountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid confirmation payload. Type DELETE to confirm.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      if (!adminClient || !req.authUser) {
        throw serviceUnavailable(
          'Account deletion requires SUPABASE_SERVICE_ROLE_KEY on the backend.',
        );
      }

      const { error } = await adminClient.auth.admin.deleteUser(req.authUser.id);
      if (error) {
        res.status(500).json({
          error: 'Failed to delete user account.',
          code: 'DELETE_FAILED',
        });
        return;
      }

      res.status(200).json({ deleted: true });
    }),
  );

  return router;
}
