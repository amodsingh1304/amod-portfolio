import { describe, expect, it } from 'vitest';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  codeProblem,
  newPasswordProblem,
  normalizeCode,
  passwordProblem,
} from '@/lib/passwordPolicy';

describe('code policy', () => {
  it('accepts 6 to 10 digits, with spaces and dashes removed', () => {
    expect(codeProblem(normalizeCode(' 123 456 '))).toBeNull();
    expect(codeProblem(normalizeCode('1234-5678'))).toBeNull();
    expect(codeProblem('1234567890')).toBeNull();
    expect(codeProblem('12345')).not.toBeNull();
    expect(codeProblem('12345678901')).not.toBeNull();
    expect(codeProblem('12345a')).not.toBeNull();
    expect(codeProblem(undefined)).not.toBeNull();
  });
});

describe('password policy', () => {
  it('matches the Supabase minimum', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(6);
    expect(passwordProblem('a'.repeat(PASSWORD_MIN_LENGTH))).toBeNull();
    expect(passwordProblem('four random words here')).toBeNull();
  });

  it('explains what is wrong', () => {
    expect(passwordProblem('')).toBe('Enter a new password');
    expect(passwordProblem(undefined)).toBe('Enter a new password');
    expect(passwordProblem('abcde')).toMatch(/at least 6/);
    expect(passwordProblem('x'.repeat(PASSWORD_MAX_LENGTH + 1))).toMatch(/characters or fewer/);
    expect(passwordProblem(' padded password ')).toMatch(/spaces at the start or end/);
  });

  it('checks the confirmation', () => {
    expect(newPasswordProblem('four random words here', 'four random words here')).toBeNull();
    expect(newPasswordProblem('four random words here', 'four random words')).toBe(
      "The two passwords don't match",
    );
    expect(newPasswordProblem('abcd', 'abcd')).toMatch(/at least/);
  });
});
