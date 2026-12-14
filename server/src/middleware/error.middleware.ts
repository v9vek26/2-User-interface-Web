import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/app-error.js';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({ message: 'Invalid request data.', errors: error.flatten().fieldErrors });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({ message: error.message, code: error.code });
    return;
  }

  if (typeof error === 'object' && error && 'status' in error && error.status === 413) {
    response.status(413).json({ message: 'That upload is too large.' });
    return;
  }

  if (typeof error === 'object' && error && 'code' in error && error.code === 11000) {
    response.status(409).json({ message: 'An account already exists for this email address.' });
    return;
  }

  console.error('Unhandled request error:', error);
  response.status(500).json({ message: 'An unexpected error occurred.' });
};
