import Link from 'next/link';
import { initialsOf } from '@/lib/content/view';
import { getOwnProfile } from '@/lib/portfolios';
import { getCurrentUser } from '@/lib/supabase/auth';

const shape =
  'sheen inline-flex h-9 items-center rounded-full bg-pure font-semibold text-amber-500 outline-pure transition-colors duration-200 hover:bg-pure/90 sm:h-10';
const photoSize = 'h-7 w-7 shrink-0 rounded-full sm:h-8 sm:w-8';

/** The way to the dashboard, before it is known who is signed in or when they have no portfolio yet. */
export function DashboardLink() {
  return (
    <Link href="/dashboard" className={`${shape} px-2.5 sm:px-5`}>
      Dashboard
    </Link>
  );
}

/** The signed-in person's photo and name, leading to their dashboard. */
export default async function AccountLink() {
  // Only the name on a button: if it cannot be found, the page must still work.
  const user = await getCurrentUser().catch(() => null);
  const profile = user && (await getOwnProfile(user.id).catch(() => null));
  if (!profile) return <DashboardLink />;

  const name = profile.name || profile.username;
  return (
    <Link href="/dashboard" title="Open your dashboard" className={`${shape} gap-2 pl-1 pr-3 sm:pr-4`}>
      {profile.photo ? (
        <img src={profile.photo} alt="" className={`${photoSize} object-cover`} />
      ) : (
        <span
          aria-hidden="true"
          className={`${photoSize} gloss flex items-center justify-center text-xs font-bold text-pure`}
        >
          {initialsOf(name)}
        </span>
      )}
      <span className="max-w-[6.5rem] truncate sm:max-w-[14rem]">{name}</span>
      <span className="sr-only">(your dashboard)</span>
    </Link>
  );
}
