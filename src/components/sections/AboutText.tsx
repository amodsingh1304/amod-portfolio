import { Introduction, StatList } from '@/components/sections/profile';
import type { Statistic } from '@/lib/content/schema';

type Props = {
  paragraphs: string[];
  stats: Statistic[];
  /** With the numbers in a row on top, or beside the text. */
  centred?: boolean;
};

/** The introduction and numbers, for the designs that show the person separately. */
export default function AboutText({ paragraphs, stats, centred = false }: Props) {
  const hasText = paragraphs.length > 0;
  if (centred) {
    return (
      <div className="reveal space-y-6">
        {stats.length > 0 && (
          <StatList
            stats={stats}
            className={
              stats.length % 2
                ? 'sm:grid-cols-3'
                : 'sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]'
            }
          />
        )}
        {hasText && <Introduction paragraphs={paragraphs} tall />}
      </div>
    );
  }
  return (
    <div className="reveal flex flex-col gap-6 lg:flex-row">
      {hasText && <Introduction paragraphs={paragraphs} tall />}
      {stats.length > 0 && (
        <StatList
          stats={stats}
          className={hasText ? 'sm:grid-cols-2 lg:w-64 lg:shrink-0 lg:grid-cols-1' : 'flex-1 sm:grid-cols-2'}
        />
      )}
    </div>
  );
}
