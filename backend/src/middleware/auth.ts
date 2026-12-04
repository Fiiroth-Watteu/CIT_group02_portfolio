import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../auth/token.js';

// Checks whether the request contains a valid Bearer token.
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authorization = req.get('authorization');

  if (!authorization) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  const userId = verifyToken(match[1]);

  if (userId === null) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Makes the authenticated user's ID available to later middleware and routes.
  res.locals.userId = userId;

  next();
}

// Checks whether the URL user ID matches the token user ID.
export function requireSameUser(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const requestedUserId = Number(req.params.id);
  const authenticatedUserId = res.locals.userId;

  if (
    !Number.isInteger(requestedUserId) ||
    requestedUserId !== authenticatedUserId
  ) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  next();
}