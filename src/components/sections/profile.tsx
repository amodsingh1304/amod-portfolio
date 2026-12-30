import { OpenDocumentButton } from '@/components/site/DocumentViewer';
import { accentAt } from '@/components/site/styles';
import { ClockIcon, CodeIcon, DownloadIcon, HeartIcon, LayersIcon } from '@/components/ui/icons';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import { downloadUrl } from '@/lib/url';

// The parts of the introduction that every design shows, each in its own place.

const STAT_ICONS = [ClockIcon, CodeIcon, LayersIcon, HeartIcon];

export type Actions = {
  resume: DocumentRef | null;
  /** The section the main button leads to. */
  featured: { id: string; title: string } | null;
  showContact: boolean;
};

export function ProfileActions({
  resume,
  featured,
  showContact,
  className = '',
  beside = false,
}: Actions & {
  className?: string;
  /** At the side of a wide window: smaller, and the menu right below already leads to the work. */
  beside?: boolean;
}) {
  const size = `px-6 py-3 ${beside ? 'xl:px-5 xl:py-2 xl:text-sm' : ''}`;
  if (!resume && !featured && !showContact) return null;
  return (
    <div className={`flex flex-wrap gap-4 ${beside ? 'xl:gap-2.5' : ''} ${className}`}>
      {resume && (
        <div className="inline-flex overflow-hidden rounded-lg border border-amber-500/60">
          <OpenDocumentButton
            document={{ title: 'Resume', ...resume }}
            className={`inline-flex items-center font-medium text-amber-300 transition hover:bg-amber-500/10 hover:text-white ${size}`}
          >
            View resume
          </OpenDocumentButton>
          <a
            href={downloadUrl(resume.url, resume.fileName || 'resume.pdf')}
            aria-label="Download resume"
            title="Download resume"
            className="inline-flex items-center border-l border-amber-500/60 px-4 text-amber-300 transition hover:bg-amber-500/10 hover:text-white"
          >
            <DownloadIcon className="h-5 w-5" />
          </a>
        </div>
      )}
      {featured && (
        <a
          href={`#${featured.id}`}
          className={`btn-shine btn-gradient inline-flex items-center rounded-lg font-medium text-pure transition hover:brightness-110 ${size} ${beside ? 'xl:hidden' : ''}`}
        >
          View {featured.title.toLowerCase()}
        </a>
      )}
      {showContact && (
        <a
          href="#contact"
          className={`btn-shine inline-flex items-center rounded-lg border border-orange-500/50 font-medium text-orange-300 transition hover:border-orange-400 hover:text-white ${size}`}
        >
          Get in touch
        </a>
      )}
    </div>
  );
}

type Stats = PortfolioContent['about']['statistics'];

export function StatList({ stats, className }: { stats: Stats; className: string }) {
  return (
    <dl className={`grid gap-3 ${className}`}>
      {stats.map(({ id, label, value }, index) => {
        const Icon = STAT_ICONS[index];
        const accent = accentAt(index);
        return (
          <div
            key={id}
            className="card-shine flex min-h-[60px] items-center gap-4 rounded-xl border border-slate-800 bg-surface p-4 text-left transition hover:border-slate-600 hover:bg-surface-hover"
          >
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${accent.bg}`}>
              <Icon className={`h-5 w-5 ${accent.text}`} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <dt className="break-words text-sm text-slate-400">{label}</dt>
              <dd className="text-gradient-primary break-words text-2xl font-bold">{value}</dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

/** Longer introductions than this (in characters) can be reached by keyboard, to scroll them. */
const LONG = 1000;

/** The introduction in its box. A long one scrolls in place, so the work below is not far away. */
export function Introduction({ paragraphs, tall = false }: { paragraphs: string[]; tall?: boolean }) {
  const long = paragraphs.join('').length > LONG;
  return (
    <div className="min-w-0 flex-1 rounded-2xl bg-gradient-to-br from-amber-500/50 via-orange-500/30 to-rose-500/50 p-[1px] shadow-lg shadow-amber-500/10">
      <div className="h-full rounded-2xl bg-surface-deep/95 p-6 pr-3 backdrop-blur-sm">
        <div
          {...(long && { role: 'region', 'aria-label': 'Introduction', tabIndex: 0 })}
          className={`thin-scrollbar space-y-4 overflow-y-auto pr-2 text-lg leading-relaxed text-slate-300 ${tall ? 'max-h-[32rem]' : 'max-h-[26rem]'}`}
        >
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="break-words">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
