import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { InfoSection, infoLink } from '@/components/site/InfoPage';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What this site collects, why, who can see it and how to delete it.',
  alternates: { canonical: '/privacy' },
};

// Keep this true: change it, and the date, together with any change to what the site stores or shares.
const UPDATED = '31 December 2026';

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" intro={`Last updated: ${UPDATED}`}>
      <InfoSection title="In short">
        <ul>
          <li>We collect only what is needed to run your account and show your portfolio.</li>
          <li>We do not show ads, track you across other sites or sell your information.</li>
          <li>Your portfolio is private until you publish it, and you can delete everything yourself.</li>
        </ul>
      </InfoSection>

      <InfoSection title="What we collect">
        <ul>
          <li>
            <strong>Your account:</strong> your email address, username and password. The password is stored
            in a scrambled form that nobody can read, including us.
          </li>
          <li>
            <strong>Your portfolio:</strong> what you choose to add, such as your name, profession, work,
            education, contact details, links, photo and PDF files.
          </li>
          <li>
            <strong>Messages:</strong> the name, email address and message sent through a contact form, your
            phone number if you add it when you contact us, and what is written in a report to us.
          </li>
          <li>
            <strong>Your inbox:</strong> the private messages you send and receive, when they were sent and
            read, and the people you block.
          </li>
          <li>
            <strong>Technical details:</strong> your internet (IP) address, used for a short time to stop spam
            and password guessing. The companies that host the site also keep ordinary server logs.
          </li>
        </ul>
      </InfoSection>

      <InfoSection title="Who can see it">
        <ul>
          <li>
            <strong>A published portfolio is public.</strong> Anyone can open it, it is listed on our{' '}
            <Link href="/portfolios" className={infoLink}>
              Published profiles
            </Link>{' '}
            page, and search engines such as Google can show it.
          </li>
          <li>Details you switch off in the dashboard are not shown on your page.</li>
          <li>
            <strong>Photos and PDFs</strong> can be opened by anyone who has the file’s own link, even before
            you publish. Do not upload private documents.
          </li>
          <li>
            Your login email is not shown to visitors. It appears on your page only if you type it in your
            contact details. If you reply to a message, the person you reply to sees your address.
          </li>
          <li>
            <strong>Private messages</strong> can be opened in the inbox only by the two people in the
            conversation. They are not end-to-end encrypted. Deleting a message you sent removes it for both
            people. A hidden copy is kept for about a week, only in case the conversation is reported, and is
            then erased. Deleting one you received removes it from your inbox only; the sender still sees it,
            and it is included if you report the conversation.
          </li>
          <li>
            The people who run this site can see stored information, including messages, when they need to fix
            or moderate it. If you report a conversation, its latest messages are emailed to them.
          </li>
        </ul>
      </InfoSection>

      <InfoSection title="Companies that help us">
        <p>These companies handle information for us. They may store it in other countries.</p>
        <ul>
          <li>
            <strong>Supabase:</strong> accounts, portfolios, private messages and uploaded files.
          </li>
          <li>
            <strong>Vercel:</strong> runs the website.
          </li>
          <li>
            <strong>Groq:</strong> an AI service. Only if you use “Read my resume” in the dashboard, the text
            of your resume is sent to it to be sorted into sections. We take out email addresses and phone
            numbers we find first, but the rest of the text is sent as it is.
          </li>
          <li>
            <strong>Google (Gmail):</strong> delivers codes, contact messages and reports. A copy of each
            stays in the mailbox we send from.
          </li>
        </ul>
      </InfoSection>

      <InfoSection title="Cookies and your browser">
        <p>
          We use one kind of cookie: the one that keeps you logged in. If you leave the dashboard without
          saving, a copy of your changes is kept in your own browser so you can get them back.
        </p>
      </InfoSection>

      <InfoSection title="How long we keep it, and how to delete it">
        <p>
          We keep your account, portfolio and private messages until you delete your account. You can change
          your details or unpublish at any time in the dashboard. See{' '}
          <Link href="/delete-account" className={infoLink}>
            how to delete your account
          </Link>
          .
        </p>
      </InfoSection>

      <InfoSection title="Young people">
        <p>
          This site is not for children under 13. If you are under 18, ask a parent or guardian before you
          create an account or publish anything about yourself.
        </p>
      </InfoSection>

      <InfoSection title="Questions">
        <p>
          To ask about your information, or to ask us for a copy, a correction or its removal,{' '}
          <Link href="/report?reason=privacy" className={infoLink}>
            write to us
          </Link>
          . If this policy changes, the new version and its date will be on this page.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
