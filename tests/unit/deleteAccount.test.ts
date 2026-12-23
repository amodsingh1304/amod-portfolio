import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const steps: string[] = [];
let accountError: { message: string } | null = null;
let filesFail = false;

vi.mock('@/lib/authApi', async (original) => ({
  ...(await original<typeof import('@/lib/authApi')>()),
  requireUser: async () => ({ id: 'user-1', email: 'owner@example.com' }),
}));
vi.mock('@/lib/supabase/auth', async (original) => ({
  ...(await original<typeof import('@/lib/supabase/auth')>()),
  createAuthClient: async () => ({
    auth: { signInWithPassword: async () => ({ error: null }), signOut: async () => ({ error: null }) },
  }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  getSupabase: () => ({
    auth: {
      admin: {
        deleteUser: async () => {
          steps.push('account');
          return { error: accountError };
        },
      },
    },
  }),
}));
vi.mock('@/lib/portfolios', async (original) => ({
  ...(await original<typeof import('@/lib/portfolios')>()),
  getOwnPortfolio: async () => ({ username: 'owner' }),
}));
vi.mock('@/lib/storage', () => ({
  deleteUserFiles: async () => {
    steps.push('files');
    if (filesFail) throw new Error('storage is down');
  },
}));
vi.mock('@/lib/revalidate', () => ({ revalidatePortfolios: () => undefined }));

const { DELETE } = await import('@/app/api/account/route');
const remove = () =>
  DELETE(
    new NextRequest('http://localhost/api/account', {
      method: 'DELETE',
      body: JSON.stringify({ password: 'a password' }),
    }),
  );

describe('deleting an account', () => {
  beforeEach(() => {
    steps.length = 0;
    accountError = null;
    filesFail = false;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('removes the files after the account', async () => {
    expect((await remove()).status).toBe(200);
    expect(steps).toEqual(['account', 'files']);
  });

  it('keeps the files when the account could not be deleted', async () => {
    accountError = { message: 'no' };
    expect((await remove()).status).toBe(500);
    expect(steps).toEqual(['account']);
  });

  it('still succeeds when only the files could not be removed', async () => {
    filesFail = true;
    expect((await remove()).status).toBe(200);
  });
});
