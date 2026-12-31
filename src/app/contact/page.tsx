import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { infoLink } from '@/components/site/InfoPage';
import SiteContactForm from '@/components/site/SiteContactForm';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Send us your question, idea or project, and we will get back to you.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <InfoPage
      current="contact"
      title="Contact us"
      intro="Have a question, an idea or want to work with us? Send your details and we will get back to you."
    >
      <SiteContactForm />
      <p className="text-sm text-slate-400">
        We use your details only to answer you. See our{' '}
        <Link href="/privacy" className={infoLink}>
          privacy policy
        </Link>
        .
      </p>
    </InfoPage>
  );
}
