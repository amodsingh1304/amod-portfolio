import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { InfoSection, infoLink } from '@/components/site/InfoPage';

export const metadata: Metadata = {
  title: 'Delete your account',
  description: 'How to delete your account and everything in it.',
  alternates: { canonical: '/delete-account' },
};

export default function DeleteAccountPage() {
  return (
    <InfoPage
      title="Delete your account"
      intro="You can delete your account and everything in it yourself, at any time."
    >
      <InfoSection title="Do it yourself">
        <ol>
          <li>
            Log in and open{' '}
            <Link href="/dashboard?tab=settings" className={infoLink}>
              Settings in your dashboard
            </Link>
            .
          </li>
          <li>
            Click <strong>Delete account</strong>.
          </li>
          <li>
            Enter your password, click <strong>Delete my account</strong> and confirm.
          </li>
        </ol>
        <p>It happens at once and cannot be undone.</p>
      </InfoSection>

      <InfoSection title="If you cannot log in">
        <p>
          First try{' '}
          <Link href="/forgot-password" className={infoLink}>
            setting a new password
          </Link>
          . If that does not work,{' '}
          <Link href="/report?reason=delete" className={infoLink}>
            ask us to delete it
          </Link>
          . We will write to the account’s email address first, to be sure the request is yours.
        </p>
      </InfoSection>

      <InfoSection title="What is deleted">
        <ul>
          <li>Your login: email address, username and password</li>
          <li>Your portfolio and its public page</li>
          <li>Every photo and PDF you uploaded</li>
          <li>All your private conversations, for the other person too</li>
        </ul>
      </InfoSection>

      <InfoSection title="What may stay for a while">
        <ul>
          <li>Emails that were already sent, such as contact messages, stay in the mailboxes they are in.</li>
          <li>Search engines may show an old copy of a published page until they check it again.</li>
          <li>
            The people who run this site, and the companies that host it, may keep backups and logs for a
            limited time.
          </li>
        </ul>
        <p>
          To hide your page without deleting anything, use <strong>Unpublish</strong> in the dashboard.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
