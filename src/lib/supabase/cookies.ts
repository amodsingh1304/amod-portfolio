/**
 * Session cookie settings. Only the server uses the session, so page scripts must not be able to
 * read it (Supabase's default allows that). `secure` stays off in development, which runs on http.
 */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
} as const;
