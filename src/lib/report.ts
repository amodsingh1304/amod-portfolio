import { z } from 'zod';
import { CONTACT_LIMITS, EMAIL_PATTERN, REPORT_REASONS } from '@/lib/constants';
import { isUsername, normalizeUsername } from '@/lib/username';

const reasonOf = (id: string) => REPORT_REASONS.find((reason) => reason.id === id);

/** A report about a profile, or a question about someone's own account. */
export const reportSchema = z
  .object({
    reason: z.string().refine((id) => reasonOf(id) !== undefined, 'Choose a reason'),
    profile: z.string().max(200).transform(normalizeUsername).default(''),
    details: z
      .string()
      .trim()
      .min(1, 'Tell us what is wrong')
      .max(CONTACT_LIMITS.message, `Use ${CONTACT_LIMITS.message} characters or fewer`),
    email: z.string().trim().max(CONTACT_LIMITS.email, 'Email address is too long').default(''),
  })
  .transform(({ reason, ...report }) => ({ ...report, reason: reasonOf(reason)! }))
  .superRefine(({ reason, profile, email }, context) => {
    const problem = (message: string) => context.addIssue({ code: 'custom', message });
    if (reason.aboutProfile && !isUsername(profile)) problem('Enter the username of the profile');
    if (email && !EMAIL_PATTERN.test(email)) problem('Enter a valid email address');
    if (!reason.aboutProfile && !email) problem('Enter your email so we can answer');
  });

export type Report = z.output<typeof reportSchema>;
