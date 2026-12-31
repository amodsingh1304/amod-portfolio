import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { infoLink } from '@/components/site/InfoPage';
import InstallButton from '@/components/site/InstallButton';
import PublicShell from '@/components/site/PublicShell';
import RevealOnScroll from '@/components/site/RevealOnScroll';
import StartLink from '@/components/site/StartLink';
import { ChevronDownIcon } from '@/components/ui/icons';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS } from '@/lib/content/schema';
import { isAiConfigured } from '@/lib/ai';
import { DESIGN_IDS } from '@/lib/content/designs';
import { THEME_IDS } from '@/lib/content/themes';
import { display } from '@/lib/fonts';
import { hasSessionCookie } from '@/lib/supabase/auth';

export const metadata: Metadata = {
  title: 'How it works',
  description: 'Create a professional portfolio without coding, in four steps, and share it with one link.',
  alternates: { canonical: '/about' },
};

const STEPS = [
  {
    title: 'Create your account',
    text: 'Choose a username and confirm your email with a code.',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  },
  {
    title: 'Choose your profession',
    text: 'You start with the right sections for your work.',
    icon: 'M4 8h16v12H4zM9 8V4h6v4M4 13h16',
  },
  {
    title: 'Fill in your details',
    text: isAiConfigured()
      ? 'Upload your resume and AI fills in your sections, or type them yourself. Then pick a design.'
      : 'Add your photo, work and resume, and pick a design and colours.',
    icon: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  },
  {
    title: 'Publish and share',
    text: 'Your page goes live. Send its link to anyone.',
    icon: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3',
  },
];

const FEATURES = [
  ['Your own link', 'One short address with your username, ready to share.'],
  [
    `${DESIGN_IDS.length} designs, ${THEME_IDS.length} colour themes`,
    'Change the look of your whole page without typing anything again.',
  ],
  ['Easy to find', 'People can search published profiles by name or job, and filter by profession.'],
  ['Contact form', 'Visitors write to you from your page, without an account. It arrives in your email.'],
  ['Private inbox', 'Chat with other members here on the site, and reply to a specific message.'],
  ['You control your chats', 'Delete messages, block or report someone, or stop new people from writing.'],
  ['Resume on your page', 'Upload a PDF. Visitors read it without leaving your portfolio.'],
  ...(isAiConfigured()
    ? [['Filled from your resume', 'AI reads your resume and fills in your sections. You check it first.']]
    : []),
  ['You choose what shows', 'Hide any detail or section, and show it again whenever you like.'],
  ['Fits every screen', 'Your page looks right on phones, tablets and computers.'],
];

const INSTALL_STEPS = [
  ['Android', 'In Chrome, open the ⋮ menu and choose “Add to Home screen” or “Install app”.'],
  ['iPhone and iPad', 'In Safari, tap the Share button, then “Add to Home Screen”.'],
  ['Computer', 'In Chrome or Edge, click the install icon at the end of the address bar.'],
];

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  { question: 'Is it free?', answer: 'Yes. Creating and publishing your portfolio is free.' },
  {
    question: 'Do I need to know coding?',
    answer: 'No. You fill in simple boxes, and the page is made for you.',
  },
  {
    question: 'Who can see my portfolio?',
    answer: (
      <>
        Only you, until you publish it. After that anyone can open it, and it is listed on the{' '}
        <Link href="/portfolios" className={infoLink}>
          Published profiles
        </Link>{' '}
        page. You can unpublish it at any time.
      </>
    ),
  },
  {
    question: 'How do I message another member?',
    answer: (
      <>
        Log in, open{' '}
        <Link href="/portfolios" className={infoLink}>
          Published profiles
        </Link>{' '}
        and choose Message on their card. You need your own portfolio first, so they can see who is writing.
        Answers arrive in your Inbox.
      </>
    ),
  },
  {
    question: 'Who can read my messages?',
    answer: (
      <>
        Only you and the person you write to can open the conversation. The people who run this site can see
        stored messages when they need to fix a problem or check a report.{' '}
        <Link href="/privacy" className={infoLink}>
          Read the privacy policy
        </Link>
        .
      </>
    ),
  },
  {
    question: 'Can I delete a message?',
    answer:
      'Yes. A message you sent is removed for both of you, and a hidden copy is kept for about a week in case it is reported. A message you received is removed from your inbox only.',
  },
  {
    question: 'How do I stop someone from messaging me?',
    answer:
      'Open the conversation and choose Block. To stop all new people, switch off “Let new people message me” in your Inbox.',
  },
  {
    question: 'Can I change my username later?',
    answer: 'Yes, in Settings. Your page moves to the new address, and the old link stops working.',
  },
  {
    question: 'How do I delete my account?',
    answer: (
      <>
        You can do it yourself in Settings.{' '}
        <Link href="/delete-account" className={infoLink}>
          See how it works
        </Link>
        .
      </>
    ),
  },
];

const heading = `${display.className} text-2xl font-bold tracking-tight text-white sm:text-4xl`;
const card = 'rounded-2xl border border-white/10 bg-surface shadow-lg shadow-shade/15';
const later = (index: number) => ({ transitionDelay: `${index * 80}ms` }) as CSSProperties;

export default async function AboutPage() {
  const signedIn = await hasSessionCookie();
  return (
    <PublicShell current="about">
      <main id="main" className="container-p w-full flex-1 space-y-14 py-5 sm:space-y-20 sm:py-8">
        <div className="gloss profiles-banner rounded-3xl px-5 py-9 text-pure sm:px-10 sm:py-14">
          <h1 className={`${display.className} text-3xl font-bold leading-tight tracking-tight sm:text-5xl`}>
            How it works
          </h1>
          <p className="mt-3 max-w-xl text-pure/90 sm:text-xl">
            Create your own professional portfolio without coding, and share it with one link.
          </p>
        </div>

        <section aria-labelledby="steps-heading">
          <h2 id="steps-heading" className={heading}>
            Four simple steps
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {STEPS.map(({ title, text, icon }, index) => (
              <li key={title} className="reveal" style={later(index)}>
                <div
                  className={`${card} flex h-full items-start gap-4 p-5 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-shade/30 motion-reduce:hover:translate-y-0 xl:flex-col xl:p-6`}
                >
                  <span className="gloss flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-pure">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-6 w-6"
                    >
                      <path d={icon} />
                    </svg>
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {index + 1}. {title}
                    </h3>
                    <p className="mt-1 text-stone-300">{text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="who-heading">
          <h2 id="who-heading" className={heading}>
            Made for your profession
          </h2>
          <p className="mt-2 text-stone-300 sm:text-lg">
            Each one starts with its own sections. You can add, rename or remove them at any time.
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {CATEGORY_IDS.map((id, index) => (
              <li key={id} className="reveal" style={later(index % 3)}>
                <div className={`${card} h-full p-5`}>
                  <h3 className="text-lg font-semibold text-white">{CATEGORIES[id].label}</h3>
                  <p className="text-sm text-stone-400">{CATEGORIES[id].examples}</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {CATEGORIES[id].sections.map(({ title }) => (
                      <li
                        key={title}
                        className="rounded-full bg-amber-500/10 px-3 py-1 text-sm font-medium text-amber-300"
                      >
                        {title}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="features-heading">
          <h2 id="features-heading" className={heading}>
            What you get
          </h2>
          <dl className="reveal mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
            {FEATURES.map(([title, text]) => (
              <div key={title} className="border-l-2 border-amber-500 pl-4">
                <dt className="text-lg font-semibold text-white">{title}</dt>
                <dd className="mt-1 text-stone-300">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="app" aria-labelledby="app-heading" className="scroll-mt-20">
          <h2 id="app-heading" className={heading}>
            Use it as an app
          </h2>
          <p className="mt-2 text-stone-300 sm:text-lg">
            Add it to your phone or computer. It is free, and opens from its own icon.
          </p>
          <InstallButton className="mt-5" />
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            {INSTALL_STEPS.map(([device, text]) => (
              <div key={device} className={`${card} p-5`}>
                <dt className="text-lg font-semibold text-white">{device}</dt>
                <dd className="mt-1 text-stone-300">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading" className={heading}>
            Common questions
          </h2>
          <div className="mt-6 max-w-3xl space-y-3">
            {QUESTIONS.map(({ question, answer }) => (
              <details key={question} name="questions" className={`setting group ${card}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-4 font-semibold text-white transition-colors hover:bg-amber-500/5 sm:px-5 [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDownIcon className="h-5 w-5 shrink-0 text-stone-400 transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <p className="px-4 pb-4 text-stone-300 sm:px-5">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="pb-6 text-center">
          <StartLink signedIn={signedIn} />
        </div>
      </main>
      <RevealOnScroll />
      <noscript>
        <style>{'.reveal{opacity:1;transform:none}'}</style>
      </noscript>
    </PublicShell>
  );
}
