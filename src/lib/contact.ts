import { z } from 'zod';
import { CONTACT_LIMITS, EMAIL_PATTERN } from '@/lib/constants';

export const contactMessageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name')
    .max(CONTACT_LIMITS.name, `Name must be ${CONTACT_LIMITS.name} characters or fewer`)
    // A newline in a header value could inject extra mail headers.
    .transform((name) => name.replace(/[\r\n]+/g, ' ')),
  email: z
    .string()
    .trim()
    .max(CONTACT_LIMITS.email, 'Email address is too long')
    .regex(EMAIL_PATTERN, 'Please enter a valid email address'),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message')
    .max(CONTACT_LIMITS.message, `Message must be ${CONTACT_LIMITS.message} characters or fewer`),
});

export type ContactMessage = z.output<typeof contactMessageSchema>;
