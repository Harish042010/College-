import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AuthenticatedRequest } from '../types/index.js';
import { unauthorized } from '../utils/errors.js';

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

export function requireAuthContext(req: AuthenticatedRequest) {
  if (!req.authUser || !req.userClient) {
    throw unauthorized();
  }
  return { user: req.authUser, client: req.userClient };
}
