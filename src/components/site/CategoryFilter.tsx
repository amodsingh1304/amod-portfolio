'use client';

import { useRouter } from 'next/navigation';
import { useId, useOptimistic, useTransition } from 'react';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS, type Category } from '@/lib/content/schema';

/** Chooses which category of profiles is listed. The choice is kept in the address. */
export default function CategoryFilter({ category }: { category: Category | undefined }) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  // Shows the new choice at once, while the list loads.
  const [selected, setSelected] = useOptimistic(category ?? '');

  function choose(value: string) {
    startTransition(() => {
      setSelected(value as Category | '');
      router.push(value ? `/portfolios?category=${value}` : '/portfolios', { scroll: false });
    });
  }

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Category
      </label>
      <div className="relative w-56">
        <select
          id={id}
          value={selected}
          onChange={(event) => choose(event.target.value)}
          aria-busy={pending}
          className="w-full cursor-pointer appearance-none rounded-full border border-transparent bg-surface py-3 pl-5 pr-11 font-medium text-white shadow-lg shadow-black/15 outline-pure [&>option]:bg-canvas"
        >
          <option value="">All categories</option>
          {CATEGORY_IDS.map((value) => (
            <option key={value} value={value}>
              {CATEGORIES[value].label}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-300"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    </div>
  );
}
