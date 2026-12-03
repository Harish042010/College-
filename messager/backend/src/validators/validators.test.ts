import { describe, expect, it } from 'vitest';
import {
  claimBundleSchema,
  registerDeviceSchema,
} from './devices.js';
import { sendEncryptedMessageSchema } from './messaging.js';

describe('Strict Zero-Knowledge Zod Validators', () => {
  it('rejects privateKey fields on device registration', () => {
    const res = registerDeviceSchema.safeParse({
      deviceName: 'Chrome',
      identityPublicKey: 'A'.repeat(43),
      signingPublicKey: 'B'.repeat(43),
      signedPrekeyPublic: 'C'.repeat(43),
      signedPrekeySignature: 'D'.repeat(86),
      oneTimePrekeys: [{ keyId: 'AAA', publicKey: 'E'.repeat(43) }],
      privateKey: 'SECRET_SHOULD_FAIL',
    });

    expect(res.success).toBe(false);
  });

  it('rejects plaintext fields on encrypted message submission', () => {
    const res = sendEncryptedMessageSchema.safeParse({
      messageId: '11111111-1111-4111-8111-111111111111',
      conversationId: '22222222-2222-4222-8222-222222222222',
      senderDeviceId: '33333333-3333-4333-8333-333333333333',
      encryptionVersion: 'olm-v2',
      plaintext: 'Leak should fail',
      encryptedPayload: {
        v: 1,
        envelopes: {
          '44444444-4444-4444-8444-444444444444': {
            version: 'olm-v2',
            messageType: 0,
            ciphertextBase64: 'A'.repeat(32),
            senderUserId: '55555555-5555-4555-8555-555555555555',
            senderDeviceId: '33333333-3333-4333-8333-333333333333',
            senderIdentityKey: 'A'.repeat(43),
            senderSigningKey: 'B'.repeat(43),
          },
        },
      },
    });

    expect(res.success).toBe(false);
  });

  it('validates claimBundleSchema with valid UUIDs', () => {
    const ok = claimBundleSchema.safeParse({
      targetUserId: '11111111-1111-4111-8111-111111111111',
      skipDeviceIds: ['22222222-2222-4222-8222-222222222222'],
    });
    expect(ok.success).toBe(true);
  });
});
