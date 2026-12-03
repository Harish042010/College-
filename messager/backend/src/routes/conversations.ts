import { Router, type RequestHandler } from 'express';
import * as messagingService from '../services/messagingService.js';
import { asyncHandler, requireAuthContext } from '../utils/http.js';
import { createDirectConversationSchema } from '../validators/messaging.js';
import { uuidSchema } from '../validators/users.js';

export function createConversationsRouter(requireAuth: RequestHandler) {
  const router = Router();

  router.get(
    '/conversations',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const conversations = await messagingService.listConversations(
        client,
        user.id,
      );
      res.status(200).json({ conversations });
    }),
  );

  router.post(
    '/conversations/direct',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const { peerUserId } = createDirectConversationSchema.parse(req.body);
      const result = await messagingService.createOrGetDirectConversation(
        client,
        peerUserId,
      );
      res.status(200).json(result);
    }),
  );

  router.get(
    '/conversations/:conversationId/members',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      const members = await messagingService.getConversationMembers(
        client,
        conversationId,
      );
      res.status(200).json({ members });
    }),
  );

  router.delete(
    '/conversations/:conversationId/leave',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      await messagingService.leaveConversation(client, conversationId, user.id);
      res.status(200).json({ left: true });
    }),
  );

  return router;
}
