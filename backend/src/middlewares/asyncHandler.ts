import { Request, Response, NextFunction, RequestHandler } from 'express';

/** Wraps async route handlers so rejected promises are forwarded to errorMiddleware */
export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
