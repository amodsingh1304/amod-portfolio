// Small shared values with no dependencies, safe to import from client components.

export const EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

export const CONTACT_LIMITS = { name: 100, email: 254, message: 5000 } as const;
