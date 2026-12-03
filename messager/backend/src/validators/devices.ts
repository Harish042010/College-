import { z } from 'zod';

const publicKeyString = z.string().min(40).max(64);
const signatureString = z.string().min(80).max(128);

export const oneTimePrekeyItemSchema = z
  .object({
    keyId: z.string().min(1).max(32),
    publicKey: publicKeyString,
  })
  .strict();

// `.strict()` rejects any unexpected privateKey / secretKey fields at validation time.
export const registerDeviceSchema = z
  .object({
    deviceName: z.string().trim().min(1).max(64),
    identityPublicKey: publicKeyString,
    signingPublicKey: publicKeyString,
    signedPrekeyPublic: publicKeyString,
    signedPrekeySignature: signatureString,
    oneTimePrekeys: z.array(oneTimePrekeyItemSchema).min(1).max(100),
  })
  .strict();

export const replenishPrekeysSchema = z
  .object({
    oneTimePrekeys: z.array(oneTimePrekeyItemSchema).min(1).max(100),
  })
  .strict();

export const rotateSignedPrekeySchema = z
  .object({
    signedPrekeyPublic: publicKeyString,
    signedPrekeySignature: signatureString,
  })
  .strict();

export const claimBundleSchema = z
  .object({
    targetUserId: z.string().uuid(),
    skipDeviceIds: z.array(z.string().uuid()).max(50).default([]),
  })
  .strict();
