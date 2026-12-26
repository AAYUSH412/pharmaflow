import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

interface AppError extends Error {
  status?: number;
  statusCode?: number;
}

export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const status = err.status || err.statusCode || 500;
  const isServerError = status >= 500;

  // Log full error server-side; never leak 5xx internals (Prisma SQL, stack traces) to clients
  if (isServerError) {
    logger.error({ err, url: req.originalUrl, method: req.method }, 'Server error');
  } else {
    logger.warn({ err: err.message, url: req.originalUrl, method: req.method, status }, 'Client error');
  }

  const clientMessage = isServerError
    ? 'Internal server error'
    : (err.message || 'Internal Server Error');

  res.status(status).json({
    success: false,
    error: clientMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
