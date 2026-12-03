import express from 'express';
import { createRequireAuth } from './middleware/auth.js';
import { errorHandler, requestLogger } from './middleware/errorAndLog.js';
import { createSecurityMiddleware } from './middleware/security.js';
import { createAccountRouter } from './routes/account.js';
import { createAttachmentsRouter } from './routes/attachments.js';
import { createConversationsRouter } from './routes/conversations.js';
import { createDevicesRouter } from './routes/devices.js';
import { createHealthRouter } from './routes/health.js';
import { createMessagesRouter } from './routes/messages.js';
import { createUsersRouter } from './routes/users.js';
import { createSupabaseAdmin } from './services/supabaseAdmin.js';
import type { BackendEnv } from './utils/env.js';

export function createApp(env: BackendEnv) {
  const app = express();
  const {
    helmetMiddleware,
    corsMiddleware,
    globalRateLimiter,
    sensitiveRateLimiter,
    messagingRateLimiter,
  } = createSecurityMiddleware(env);
  const adminClient = createSupabaseAdmin(env);
  const requireAuth = createRequireAuth(env, adminClient);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(requestLogger);
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(globalRateLimiter);
  app.use(express.json({ limit: '256kb' }));

  app.use('/api', createHealthRouter(env));
  app.use('/api', createUsersRouter(requireAuth, sensitiveRateLimiter));
  app.use('/api', createDevicesRouter(requireAuth, sensitiveRateLimiter));
  app.use('/api', createConversationsRouter(requireAuth));
  app.use('/api', createMessagesRouter(requireAuth, messagingRateLimiter));
  app.use('/api', createAttachmentsRouter(requireAuth, messagingRateLimiter));
  app.use(
    '/api',
    createAccountRouter(requireAuth, sensitiveRateLimiter, adminClient),
  );

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);

  return app;
}
