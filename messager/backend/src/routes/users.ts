import { Router, type RequestHandler } from 'express';
import * as userService from '../services/userService.js';
import { asyncHandler, requireAuthContext } from '../utils/http.js';
import {
  blockUserSchema,
  privacySettingsSchema,
  reportUserSchema,
  searchUsersQuerySchema,
  updateProfileSchema,
  uuidSchema,
} from '../validators/users.js';

export function createUsersRouter(
  requireAuth: RequestHandler,
  sensitiveLimiter: RequestHandler,
) {
  const router = Router();

  router.get(
    '/users/search',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const { q } = searchUsersQuerySchema.parse(req.query);
      const users = await userService.searchUsers(client, q);
      res.status(200).json({ users });
    }),
  );

  router.get(
    '/users/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const profile = await userService.getOwnProfile(client, user.id);
      res.status(200).json({ profile });
    }),
  );

  router.patch(
    '/users/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const updates = updateProfileSchema.parse(req.body);
      const profile = await userService.updateOwnProfile(client, user.id, updates);
      res.status(200).json({ profile });
    }),
  );

  router.put(
    '/users/privacy',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const settings = privacySettingsSchema.parse(req.body);
      const saved = await userService.updatePrivacySettings(client, user.id, settings);
      res.status(200).json({ privacySettings: saved });
    }),
  );

  router.post(
    '/users/block',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const { blockedUserId } = blockUserSchema.parse(req.body);
      await userService.blockUser(client, user.id, blockedUserId);
      res.status(200).json({ blocked: true });
    }),
  );

  router.delete(
    '/users/block/:userId',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const blockedUserId = uuidSchema.parse(req.params.userId);
      await userService.unblockUser(client, user.id, blockedUserId);
      res.status(200).json({ unblocked: true });
    }),
  );

  router.post(
    '/users/report',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const { reportedUserId, reason } = reportUserSchema.parse(req.body);
      await userService.reportUser(client, user.id, reportedUserId, reason);
      res.status(201).json({ reported: true });
    }),
  );

  return router;
}
