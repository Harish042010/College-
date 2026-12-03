import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const updateProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,24}$/, 'Invalid username format')
      .optional(),
    displayName: z.string().trim().min(1).max(64).optional(),
    bio: z.string().max(280).nullable().optional(),
  })
  .strict();

export const searchUsersQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(40),
  })
  .strict();

export const blockUserSchema = z
  .object({
    blockedUserId: uuidSchema,
  })
  .strict();

export const reportUserSchema = z
  .object({
    reportedUserId: uuidSchema,
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const privacySettingsSchema = z
  .object({
    showOnlineStatus: z.boolean(),
    showLastSeen: z.boolean(),
    sendReadReceipts: z.boolean(),
    sendTypingIndicators: z.boolean(),
  })
  .strict();
