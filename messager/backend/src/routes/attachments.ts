import { Router, type RequestHandler } from 'express';
import * as attachmentService from '../services/attachmentService.js';
import { asyncHandler, requireAuthContext } from '../utils/http.js';
import {
  requestAttachmentDownloadSchema,
  requestAttachmentUploadSchema,
} from '../validators/messaging.js';
import { uuidSchema } from '../validators/users.js';

export function createAttachmentsRouter(
  requireAuth: RequestHandler,
  messagingLimiter: RequestHandler,
) {
  const router = Router();

  router.post(
    '/attachments/upload-url',
    requireAuth,
    messagingLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const input = requestAttachmentUploadSchema.parse(req.body);
      const result = await attachmentService.requestAttachmentUpload(
        client,
        user.id,
        input,
      );
      res.status(201).json(result);
    }),
  );

  router.post(
    '/attachments/download-url',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const { attachmentId, conversationId } =
        requestAttachmentDownloadSchema.parse(req.body);
      const result = await attachmentService.requestAttachmentDownload(
        client,
        attachmentId,
        conversationId,
      );
      res.status(200).json(result);
    }),
  );

  router.delete(
    '/attachments/:attachmentId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const attachmentId = uuidSchema.parse(req.params.attachmentId);
      const result = await attachmentService.deleteAttachment(
        client,
        attachmentId,
        user.id,
      );
      res.status(200).json(result);
    }),
  );

  return router;
}
