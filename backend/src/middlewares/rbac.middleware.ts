import { Response, NextFunction } from 'express';
import { AuthedRequest } from './auth.middleware';
import { ApiError } from '../utils/apiError';

export function requireRole(...roles: Array<'ADMIN' | 'ORGANISER' | 'CUSTOMER'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, 'Not authenticated'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, `Requires one of roles: ${roles.join(', ')}`));
    }
    next();
  };
}
