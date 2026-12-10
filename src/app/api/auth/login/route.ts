import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  checkPassword,
  createSessionToken,
  isPasswordConfigured,
  sessionCookieOptions,
} from '@/lib/session';
import { clearRateLimit, clientIp, isRateLimited } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  try {
    if (!isPasswordConfigured()) {
      return NextResponse.json({ error: 'Admin login is not configured' }, { status: 503 });
    }

    const limitKey = `login:${clientIp(request)}`;
    if (isRateLimited(limitKey, 5, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const { password } = await request.json();

    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    if (!checkPassword(password)) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    clearRateLimit(limitKey);
    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, createSessionToken(), {
      ...sessionCookieOptions,
      maxAge: SESSION_MAX_AGE,
    });
    return response;
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
