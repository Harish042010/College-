import { z } from 'zod';

export const createDirectConversationSchema = z
  .object({
    peerUserId: z.string().uuid(),
  })
  .strict();

const olmEnvelopeSchema = z
  .object({
    version: z.literal('olm-v2'),
    messageType: z.number().int().min(0).max(1),
    ciphertextBase64: z.string().min(16).max(65536),
    senderUserId: z.string().uuid(),
    senderDeviceId: z.string().uuid(),
    senderIdentityKey: z.string().min(40).max(64),
    senderSigningKey: z.string().min(40).max(64),
  })
  .strict();

// Enforces ciphertext-only payloads: `.strict()` prevents plaintext fields from ever being accepted.
export const sendEncryptedMessageSchema = z
  .object({
    messageId: z.string().uuid(),
    conversationId: z.string().uuid(),
    senderDeviceId: z.string().uuid(),
    encryptionVersion: z.literal('olm-v2').default('olm-v2'),
    encryptedPayload: z
      .object({
        v: z.literal(1),
        envelopes: z
          .record(z.string().uuid(), olmEnvelopeSchema)
          .refine((obj) => Object.keys(obj).length >= 1, {
            message: 'At least one encrypted device envelope is required.',
          }),
      })
      .strict(),
  })
  .strict();

export const paginationQuerySchema = z
  .object({
    before: z.string().datetime().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const markDeliveredSchema = z
  .object({
    messageIds: z.array(z.string().uuid()).min(1).max(100),
  })
  .strict();

export const markReadSchema = z
  .object({
    messageIds: z.array(z.string().uuid()).min(1).max(100),
    lastMessageId: z.string().uuid().nullable(),
  })
  .strict();

export const requestAttachmentUploadSchema = z
  .object({
    conversationId: z.string().uuid(),
    encryptedSize: z.number().int().min(1).max(27262976),
    encryptionVersion: z.literal('aes-256-gcm-v1').default('aes-256-gcm-v1'),
  })
  .strict();

export const requestAttachmentDownloadSchema = z
  .object({
    attachmentId: z.string().uuid(),
    conversationId: z.string().uuid(),
  })
  .strict();
