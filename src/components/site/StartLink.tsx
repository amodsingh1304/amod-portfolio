import Link from 'next/link';

/** The site's main button: makes a portfolio, or opens the one someone already has. */
export default function StartLink({ signedIn }: { signedIn: boolean }) {
  return (
    <Link
      href={signedIn ? '/dashboard' : '/signup'}
      className="gloss sheen inline-block rounded-full px-8 py-4 text-lg font-semibold text-pure transition-[filter] duration-300 hover:brightness-110"
    >
      {signedIn ? 'Open my dashboard' : 'Create your portfolio'}
    </Link>
  );
}
