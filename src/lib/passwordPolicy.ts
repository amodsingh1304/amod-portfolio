// Rules for passwords and emailed codes. No dependencies: shared by the forms and the API.

/** Supabase Auth's smallest allowed minimum; raise it in both places together. */
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 72;

/** Supabase emails 6-digit codes by default; projects can configure up to 10. */
export const CODE_MIN_LENGTH = 6;
export const CODE_MAX_LENGTH = 10;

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

/** Strips the spaces and dashes people type or paste into a code. */
export function normalizeCode(code: string): string {
  return code.replace(/[\s-]+/g, '');
}

/** Why `code` cannot be an emailed code, or null when it looks like one. */
export function codeProblem(code: unknown): string | null {
  if (typeof code !== 'string' || !code) return 'Enter the code from the email';
  return new RegExp(`^\\d{${CODE_MIN_LENGTH},${CODE_MAX_LENGTH}}$`).test(code)
    ? null
    : 'Enter the code exactly as it appears in the email';
}
