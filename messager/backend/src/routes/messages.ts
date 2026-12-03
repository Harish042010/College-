import { Router, type RequestHandler } from 'express';
import * as messagingService from '../services/messagingService.js';
import { asyncHandler, requireAuthContext } from '../utils/http.js';
import {
  markDeliveredSchema,
  markReadSchema,
  paginationQuerySchema,
  sendEncryptedMessageSchema,
} from '../validators/messaging.js';
import { uuidSchema } from '../validators/users.js';

export function createMessagesRouter(
  requireAuth: RequestHandler,
  messagingLimiter: RequestHandler,
) {
  const router = Router();

  router.post(
    '/messages',
    requireAuth,
    messagingLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const input = sendEncryptedMessageSchema.parse(req.body);
      const message = await messagingService.sendEncryptedMessage(
        client,
        user.id,
        input,
      );
      res.status(201).json({ message });
    }),
  );

  router.get(
    '/messages/:conversationId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      const { before, limit } = paginationQuerySchema.parse(req.query);
      const messages = await messagingService.fetchMessages(
        client,
        conversationId,
        before,
        limit,
      );
      res.status(200).json({ messages });
    }),
  );

  router.post(
    '/messages/:conversationId/delivered',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      const { messageIds } = markDeliveredSchema.parse(req.body);
      const result = await messagingService.markMessagesDelivered(
        client,
        conversationId,
        messageIds,
      );
      res.status(200).json(result);
    }),
  );

  router.post(
    '/messages/:conversationId/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      const { messageIds, lastMessageId } = markReadSchema.parse(req.body);
      const result = await messagingService.markMessagesRead(
        client,
        conversationId,
        messageIds,
        lastMessageId,
      );
      res.status(200).json(result);
    }),
  );

  router.delete(
    '/messages/:conversationId/:messageId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const conversationId = uuidSchema.parse(req.params.conversationId);
      const messageId = uuidSchema.parse(req.params.messageId);
      const result = await messagingService.deleteMessage(
        client,
        conversationId,
        messageId,
        user.id,
      );
      res.status(200).json({ deleted: result });
    }),
  );

  return router;
}
