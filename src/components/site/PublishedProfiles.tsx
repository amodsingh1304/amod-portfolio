import Link from 'next/link';
import CategoryFilter from '@/components/site/CategoryFilter';
import PortfolioGrid from '@/components/site/PortfolioGrid';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS, type Category } from '@/lib/content/schema';
import { display } from '@/lib/fonts';
import { listPublishedPortfolios } from '@/lib/portfolios';

const PER_PAGE = 24;

/** The address of the list for a category and page, leaving out the defaults. */
function listUrl(category: Category | undefined, page = 1): string {
  const query = new URLSearchParams();
  if (category) query.set('category', category);
  if (page > 1) query.set('page', String(page));
  return query.size > 0 ? `/portfolios?${query}` : '/portfolios';
}

const pageLink =
  'rounded-full border border-white/25 px-5 py-2 font-medium text-white transition-colors hover:border-white/60 hover:bg-white/5';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Every published portfolio, newest first, with a filter by category. */
export default async function PublishedProfiles({ searchParams }: Props) {
  const query = await searchParams;
  const category = CATEGORY_IDS.find((id) => id === query.category);
  const requested = Number(query.page);
  const page = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 10_000) : 1;
  const result = await listPublishedPortfolios({ category, limit: PER_PAGE, offset: (page - 1) * PER_PAGE });

  return (
    <section aria-labelledby="profiles-heading" className="container-p w-full pb-16 pt-5 sm:pt-8">
      <div className="gloss profiles-banner mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-3xl px-5 py-7 text-pure sm:mb-8 sm:px-10 sm:py-10">
        <div>
          <h1
            id="profiles-heading"
            className={`${display.className} text-3xl font-bold leading-tight tracking-tight sm:text-5xl`}
          >
            Published profiles
          </h1>
          <p className="mt-2 text-pure/90 sm:text-lg">Find people by profession and see their work.</p>
        </div>
        <CategoryFilter category={category} />
      </div>

      {!result ? (
        <p role="alert" className="py-10 text-lg text-stone-300">
          The profiles could not be loaded. Please reload this page in a moment.
        </p>
      ) : result.portfolios.length > 0 ? (
        <PortfolioGrid portfolios={result.portfolios} />
      ) : (
        <p className="py-10 text-lg text-stone-300">
          {page > 1
            ? 'There are no more profiles.'
            : category
              ? `No profiles in ${CATEGORIES[category].label} yet.`
              : 'No profiles are published yet.'}
        </p>
      )}

      {result && (page > 1 || result.hasMore) && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4">
          {page > 1 && (
            <Link href={listUrl(category, page - 1)} className={pageLink}>
              ← Newer
            </Link>
          )}
          <span className="text-stone-400">Page {page}</span>
          {result.hasMore && (
            <Link href={listUrl(category, page + 1)} className={pageLink}>
              Older →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
