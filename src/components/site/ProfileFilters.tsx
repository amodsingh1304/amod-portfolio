'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useOptimistic, useRef, useTransition } from 'react';
import { ChevronDownIcon, SearchIcon } from '@/components/ui/icons';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS, type Category } from '@/lib/content/schema';
import { SEARCH_MAX_LENGTH, cleanSearch, profilesUrl } from '@/lib/profileSearch';

/** How long typing must pause before the list is searched. */
const TYPING_PAUSE_MS = 350;

const field =
  'w-full rounded-full border border-transparent bg-surface py-3 font-medium text-white shadow-lg shadow-black/15 outline-pure';
const fieldIcon = 'pointer-events-none absolute top-1/2 -translate-y-1/2 text-stone-300';

/** Searches the listed profiles and picks their category. Both are kept in the address. */
export default function ProfileFilters({
  category,
  search,
}: {
  category: Category | undefined;
  search: string;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  // Shows the new choice at once, while the list loads.
  const [selected, setSelected] = useOptimistic<Category | ''>(category ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Follow the address when it changes some other way, such as the back button, but never replace
  // what someone is typing.
  useEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement !== input) input.value = search;
  }, [search]);

  function show(nextCategory: Category | '', history: 'push' | 'replace') {
    clearTimeout(timer.current);
    const nextSearch = cleanSearch(inputRef.current?.value);
    startTransition(() => {
      setSelected(nextCategory);
      const url = profilesUrl({ category: nextCategory || undefined, search: nextSearch });
      router[history](url, { scroll: false });
    });
  }

  return (
    <form
      role="search"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        show(selected, 'replace');
      }}
      className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row"
    >
      <div className="relative sm:w-64">
        <label htmlFor={`${id}-search`} className="sr-only">
          Search profiles
        </label>
        <SearchIcon className={`${fieldIcon} left-4 h-5 w-5`} />
        <input
          ref={inputRef}
          id={`${id}-search`}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={SEARCH_MAX_LENGTH}
          defaultValue={search}
          placeholder="Search name or job"
          onChange={() => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => show(selected, 'replace'), TYPING_PAUSE_MS);
          }}
          className={`${field} pl-11 pr-4 placeholder:text-stone-400`}
        />
      </div>
      <div className="relative sm:w-52">
        <label htmlFor={`${id}-category`} className="sr-only">
          Category
        </label>
        <select
          id={`${id}-category`}
          value={selected}
          onChange={(event) => show(event.target.value as Category | '', 'push')}
          className={`${field} cursor-pointer appearance-none pl-5 pr-11 [&>option]:bg-canvas`}
        >
          <option value="">All categories</option>
          {CATEGORY_IDS.map((value) => (
            <option key={value} value={value}>
              {CATEGORIES[value].label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className={`${fieldIcon} right-4 h-4 w-4`} />
      </div>
    </form>
  );
}
