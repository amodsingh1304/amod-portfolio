// Rules for new admin passwords. No dependencies: shared by the forms and the API.

export const PASSWORD_MIN_LENGTH = 5;
export const PASSWORD_MAX_LENGTH = 128;
/** Emailed one-time codes: digits, how long they last, and wrong tries before they stop working. */
export const CODE_LENGTH = 6;
export const CODE_MINUTES = 10;
export const CODE_MAX_ATTEMPTS = 5;

/** Why `password` cannot be used as a new password, or null when it can. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string' || !password) return 'Enter a new password';
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Use ${PASSWORD_MAX_LENGTH} characters or fewer`;
  // Pasted passwords often pick up a stray space that the user never types again.
  if (password !== password.trim()) return 'Remove the spaces at the start or end';
  return null;
}

/** `passwordProblem`, plus a check that the confirmation matches. */
export function newPasswordProblem(password: string, confirmation: string): string | null {
  return passwordProblem(password) ?? (password === confirmation ? null : "The two passwords don't match");
}

/** Strips the spaces people type or paste into a code. */
export function normalizeCode(code: string): string {
  return code.replace(/\s+/g, '');
}

/** Why `code` cannot be an emailed code, or null when it looks like one. */
export function codeProblem(code: unknown): string | null {
  if (typeof code !== 'string' || !code) return 'Enter the code from the email';
  return new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code) ? null : `The code is ${CODE_LENGTH} digits`;
}
