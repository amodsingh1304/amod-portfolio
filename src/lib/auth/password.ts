// Password hashing (scrypt) and emailed one-time codes. Server code only.
import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { CODE_LENGTH } from '@/lib/passwordPolicy';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const PARAMS = { N: 16384, r: 8, p: 1 } as const;
const MAX_MEMORY = 64 * 1024 * 1024;

function deriveKey(password: string, salt: Buffer, params: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { ...params, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** A salted hash in the form `scrypt$N$r$p$salt$key` (base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64url'), key.toString('base64url')].join(
    '$',
  );
}

export async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;

  const params = { N: Number(n), r: Number(r), p: Number(p) };
  if (!Object.values(params).every((value) => Number.isSafeInteger(value) && value > 0)) return false;

  const expected = Buffer.from(key, 'base64url');
  if (expected.length !== KEY_LENGTH) return false;

  try {
    return timingSafeEqual(await deriveKey(password, Buffer.from(salt, 'base64url'), params), expected);
  } catch {
    return false;
  }
}

/** A random numeric code for an email, e.g. "042917". */
export function newOneTimeCode(): string {
  return randomInt(0, 10 ** CODE_LENGTH)
    .toString()
    .padStart(CODE_LENGTH, '0');
}

/**
 * Codes are stored only as a keyed hash. A plain hash of six digits could be reversed in
 * milliseconds; with SESSION_SECRET as the key, a leaked row reveals nothing.
 */
export function hashOneTimeCode(code: string, purpose: 'reset' | 'email'): string {
  return createHmac('sha256', process.env.SESSION_SECRET ?? '')
    .update(`${purpose}:${code}`)
    .digest('base64url');
}
