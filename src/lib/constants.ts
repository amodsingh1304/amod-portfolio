// Small shared values with no dependencies, safe to import from client components.

export const EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

export const CONTACT_LIMITS = { name: 100, email: 254, phone: 30, message: 5000 } as const;

/** Private messages: characters each, and how many of things are loaded, reported or allowed. */
export const MESSAGE_LIMITS = {
  body: 2000,
  conversations: 200,
  page: 100,
  reported: 20,
  newPerDay: 10,
  /** How long a message its sender deleted is kept for a report. */
  deletedDays: 7,
} as const;

/** Carries the portfolio version an editor started from, so an old tab cannot undo newer work. */
export const VERSION_HEADER = 'X-Portfolio-Version';

/** Why someone writes to the people who run the site. The rest are about the sender's own account. */
export const REPORT_REASONS = [
  { id: 'fake', label: 'It pretends to be someone else', aboutProfile: true },
  { id: 'false', label: 'False information or a scam', aboutProfile: true },
  { id: 'harmful', label: 'Offensive or harmful content', aboutProfile: true },
  { id: 'copied', label: 'It uses my photo, work or details', aboutProfile: true },
  { id: 'other', label: 'Something else about a profile', aboutProfile: true },
  { id: 'delete', label: 'Delete my account', aboutProfile: false },
  { id: 'privacy', label: 'A question about my information', aboutProfile: false },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];
