import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type { AuthenticatedRequest } from '../types/index.js';
import { AppError } from '../utils/errors.js';

/**
 * Privacy-preserving request logger: records only method, path, status, duration,
 * and correlation ID. Never logs tokens, request bodies, keys, or message payloads.
 */
export function requestLogger(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    const durationMs = Date.now() - startedAt;
    console.info(
      JSON.stringify({
        ts: new Date().toISOString(),
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs,
      }),
    );
  });

  next();
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed.',
      code: 'VALIDATION_ERROR',
      issues: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  // Never leak internal stack traces or sensitive metadata to callers.
  res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}
