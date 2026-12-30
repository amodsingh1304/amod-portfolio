import { initialsOf } from '@/lib/content/view';
import type { Person } from '@/lib/messages';

export default function Avatar({ person }: { person: Person }) {
  const shape = 'h-11 w-11 shrink-0 rounded-full';
  return person.photo ? (
    <img src={person.photo} alt="" className={`${shape} object-cover`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${shape} gloss flex items-center justify-center text-sm font-bold text-pure`}
    >
      {initialsOf(person.name)}
    </span>
  );
}
