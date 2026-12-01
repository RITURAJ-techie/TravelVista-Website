import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** An error we expect and want to show to the user with a specific HTTP status. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = 'ERROR',
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.path}`, 'NOT_FOUND'));
};

/** PostgreSQL error codes we translate into friendly messages. */
function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof e?.code === 'string') return e.code;
  if (typeof e?.cause?.code === 'string') return e.cause.code;
  return undefined;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; '),
        details: err.issues,
      },
    });
    return;
  }
  if (err?.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'The photo is too large (max 5 MB)' : `Upload failed: ${err.message}`;
    res.status(400).json({ error: { code: 'BAD_UPLOAD', message: msg } });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON' } });
    return;
  }
  const code = pgCode(err);
  if (code === '23505') {
    res.status(409).json({ error: { code: 'DUPLICATE', message: 'A record with these details already exists' } });
    return;
  }
  if (code === '23503') {
    res.status(409).json({ error: { code: 'REFERENCE_ERROR', message: 'This record is linked to other data and cannot be changed this way' } });
    return;
  }
  if (code === '23514') {
    res.status(409).json({ error: { code: 'CONSTRAINT_VIOLATION', message: 'The change violates a data rule (for example capacity or price limits)' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on the server' } });
};
