import 'server-only';
import { isAuthError, type AuthError, type User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { CONTACT_LIMITS, EMAIL_PATTERN } from '@/lib/constants';
import { EmailNotConfiguredError, TooManyCodesError } from '@/lib/emailCodes';
import { HttpError, jsonError, readJson } from '@/lib/http';
import { MessageError } from '@/lib/messages';
import {
  PortfolioConflictError,
  PortfolioNotReadyError,
  PortfolioStoreError,
  StorageNotConfiguredError,
  UsernameTakenError,
} from '@/lib/portfolios';
import { AuthNotConfiguredError, getCurrentUser } from '@/lib/supabase/auth';

/** The signed-in user, or a 401 response to return as is. */
export async function requireUser(): Promise<User | NextResponse> {
  try {
    const user = await getCurrentUser();
    return user ?? jsonError('Your session has ended. Please log in again.', 401);
  } catch (error) {
    return errorResponse(error);
  }
}

/** Turns a Supabase Auth error into a response. Its 4xx messages are written for end users. */
export function authErrorResponse(error: AuthError): NextResponse {
  if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
    return jsonError('Too many attempts. Please wait a minute and try again.', 429);
  }
  if (error.code === 'email_not_confirmed') {
    return jsonError('Confirm your email first: enter the code we sent you.', 403, {
      needsConfirmation: true,
    });
  }
  if (error.status && error.status >= 400 && error.status < 500) return jsonError(error.message, 400);
  console.error('Supabase Auth error:', error.status, error.code, error.message);
  return jsonError('Something went wrong. Please try again.', 502);
}

/** Maps the errors this app throws to responses; anything else is logged and hidden. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AuthNotConfiguredError || error instanceof StorageNotConfiguredError) {
    console.error(error.message);
    return jsonError('Accounts are not available on this site right now.', 503);
  }
  if (error instanceof EmailNotConfiguredError) {
    console.error(error.message);
    return jsonError('Email codes are not available on this site right now.', 503);
  }
  if (error instanceof TooManyCodesError) return jsonError(error.message, 429);
  if (isAuthError(error)) return authErrorResponse(error);
  if (error instanceof HttpError) return jsonError(error.message, error.status);
  if (error instanceof MessageError) return jsonError(error.message, error.status);
  if (error instanceof UsernameTakenError) return jsonError(error.message, 409);
  if (error instanceof PortfolioConflictError) return jsonError(error.message, 409, { conflict: true });
  if (error instanceof PortfolioNotReadyError) return jsonError(error.message, 400);
  if (error instanceof PortfolioStoreError) return jsonError(error.message, 500);
  console.error('Unexpected error:', error);
  return jsonError('Something went wrong. Please try again.', 500);
}

/** Reads a small JSON object body, or returns the error response to send. */
export async function readBody<T extends Record<string, unknown>>(
  request: Request,
  maxBytes = 2048,
): Promise<Partial<T> | NextResponse> {
  try {
    const body = await readJson(request, maxBytes);
    return (body && typeof body === 'object' ? body : {}) as Partial<T>;
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }
}

/** A trimmed, lowercased email if it looks valid, else null. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= CONTACT_LIMITS.email && EMAIL_PATTERN.test(email) ? email : null;
}
