import type { Request, Response, NextFunction } from 'express';
import {
  FirebaseTokenError,
  verifyFirebaseIdToken,
  type VerifiedFirebaseUser,
} from '../lib/verifyFirebaseToken.ts';

export interface AuthRequest extends Request {
  user?: VerifiedFirebaseUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Please sign in to access your account.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Please sign in to access your account.',
    });
    return;
  }

  try {
    req.user = await verifyFirebaseIdToken(token);
    next();
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    if (error instanceof FirebaseTokenError && error.code === 'AUTH_UNAVAILABLE') {
      console.warn(
        JSON.stringify({
          event: 'firebase_cert_fetch_failed',
          errorName: error.cause instanceof Error ? error.cause.name : 'UnknownError',
        }),
      );
      res.status(503).json({
        code: 'AUTH_UNAVAILABLE',
        message: 'Sign-in verification is temporarily unavailable. Please try again in a moment.',
      });
      return;
    }

    console.warn(
      JSON.stringify({
        event: 'firebase_token_rejected',
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }),
    );
    res.status(401).json({
      code: 'INVALID_TOKEN',
      message: 'Your sign-in session expired. Please sign in again.',
    });
  }
};
