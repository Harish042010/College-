import request from 'supertest';
import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createApp } from './app.js';
import { errorHandler } from './middleware/errorAndLog.js';
import { createAccountRouter } from './routes/account.js';
import { createDevicesRouter } from './routes/devices.js';
import { createMessagesRouter } from './routes/messages.js';

const testEnv = {
  NODE_ENV: 'test' as const,
  PORT: 4000,
  FRONTEND_URL: 'http://localhost:5173',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};

describe('Vesper Backend Server Security & APIs', () => {
  it('returns health status, security headers, and rate-limit headers', async () => {
    const app = createApp(testEnv);
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.supabaseAuthConfigured).toBe(true);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['ratelimit']).toBeDefined();
    expect(res.headers['ratelimit-policy']).toBeDefined();
  });

  it('returns 404 on unknown endpoints', async () => {
    const app = createApp(testEnv);
    const res = await request(app).get('/api/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('rejects unauthenticated access across protected domains', async () => {
    const app = createApp(testEnv);

    const endpoints = [
      request(app).get('/api/users/me'),
      request(app).get('/api/devices'),
      request(app).get('/api/conversations'),
      request(app).post('/api/messages').send({}),
      request(app).post('/api/attachments/upload-url').send({}),
      request(app).delete('/api/account').send({ confirmation: 'DELETE' }),
    ];

    const responses = await Promise.all(endpoints);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it('enforces Zod strict validation and rejects plaintext/privateKey smuggling on authenticated routes', async () => {
    const mockClient = {} as unknown as SupabaseClient;
    const fakeAuth: express.RequestHandler = (req, _res, next) => {
      Object.assign(req, {
        authUser: { id: '55555555-5555-4555-8555-555555555555' },
        userClient: mockClient,
      });
      next();
    };
    const noopLimiter: express.RequestHandler = (_req, _res, next) => next();

    const app = express();
    app.use(express.json());
    app.use('/api', createDevicesRouter(fakeAuth, noopLimiter));
    app.use('/api', createMessagesRouter(fakeAuth, noopLimiter));
    app.use(errorHandler);

    const devRes = await request(app)
      .post('/api/devices/register')
      .send({
        deviceName: 'Test',
        identityPublicKey: 'A'.repeat(43),
        signingPublicKey: 'B'.repeat(43),
        signedPrekeyPublic: 'C'.repeat(43),
        signedPrekeySignature: 'D'.repeat(86),
        oneTimePrekeys: [{ keyId: '1', publicKey: 'E'.repeat(43) }],
        privateKey: 'MUST_REJECT',
      });
    expect(devRes.status).toBe(400);
    expect(devRes.body.code).toBe('VALIDATION_ERROR');

    const msgRes = await request(app)
      .post('/api/messages')
      .send({
        messageId: '11111111-1111-4111-8111-111111111111',
        conversationId: '22222222-2222-4222-8222-222222222222',
        senderDeviceId: '33333333-3333-4333-8333-333333333333',
        plaintext: 'MUST_REJECT',
        encryptedPayload: { v: 1, envelopes: {} },
      });
    expect(msgRes.status).toBe(400);
    expect(msgRes.body.code).toBe('VALIDATION_ERROR');

    const badUuid = await request(app).get('/api/messages/not-a-uuid');
    expect(badUuid.status).toBe(400);
  });

  it('enforces admin deletion confirmation and service-role availability', async () => {
    const deleteUser = vi.fn().mockResolvedValue({ error: null });
    const mockAdmin = {
      auth: {
        admin: { deleteUser },
      },
    } as unknown as SupabaseClient;

    const fakeAuth: express.RequestHandler = (req, _res, next) => {
      Object.assign(req, {
        authUser: { id: 'user-123' },
        userClient: mockAdmin,
      });
      next();
    };
    const noopLimiter: express.RequestHandler = (_req, _res, next) => next();

    const appNoAdmin = express();
    appNoAdmin.use(express.json());
    appNoAdmin.use('/api', createAccountRouter(fakeAuth, noopLimiter, null));
    appNoAdmin.use(errorHandler);

    const missingAdminRes = await request(appNoAdmin)
      .delete('/api/account')
      .send({ confirmation: 'DELETE' });
    expect(missingAdminRes.status).toBe(503);

    const appWithAdmin = express();
    appWithAdmin.use(express.json());
    appWithAdmin.use('/api', createAccountRouter(fakeAuth, noopLimiter, mockAdmin));
    appWithAdmin.use(errorHandler);

    const badConfirm = await request(appWithAdmin)
      .delete('/api/account')
      .send({ confirmation: 'NO' });
    expect(badConfirm.status).toBe(400);

    const ok = await request(appWithAdmin)
      .delete('/api/account')
      .send({ confirmation: 'DELETE' });
    expect(ok.status).toBe(200);
    expect(ok.body.deleted).toBe(true);
    expect(deleteUser).toHaveBeenCalledWith('user-123');
  });
});
