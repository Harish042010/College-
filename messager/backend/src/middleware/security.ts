import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import type { BackendEnv } from '../utils/env.js';

export function createSecurityMiddleware(env: BackendEnv) {
  const allowedOrigins = env.FRONTEND_URL.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts:
      env.NODE_ENV === 'production'
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
  });

  const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS policy.'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const globalRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
  });

  // Strict throttling for sensitive identity, prekey claim, report, and deletion actions
  const sensitiveRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many sensitive requests. Try again later.',
      code: 'SENSITIVE_RATE_LIMITED',
    },
  });

  const messagingRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Messaging rate limit exceeded. Please pause briefly.',
      code: 'MESSAGE_RATE_LIMITED',
    },
  });

  return {
    helmetMiddleware,
    corsMiddleware,
    globalRateLimiter,
    sensitiveRateLimiter,
    messagingRateLimiter,
  };
}
