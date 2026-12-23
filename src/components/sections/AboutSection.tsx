import { OpenDocumentButton } from '@/components/site/DocumentViewer';
import { accentAt } from '@/components/site/styles';
import { ClockIcon, CodeIcon, DownloadIcon, HeartIcon, LayersIcon } from '@/components/ui/icons';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import { paragraphsOf } from '@/lib/content/view';
import { downloadUrl } from '@/lib/url';

type Props = {
  hero: PortfolioContent['hero'];
  /** What to call them when the title is hidden. */
  label: string;
  about: PortfolioContent['about'];
  settings: PortfolioContent['settings']['hero'];
  resume: DocumentRef | null;
  /** The section the main button leads to. */
  featured: { id: string; title: string } | null;
  showContact: boolean;
};

const STAT_ICONS = [ClockIcon, CodeIcon, LayersIcon, HeartIcon];

export default function AboutSection({ hero, label, about, settings, resume, featured, showContact }: Props) {
  const paragraphs = paragraphsOf(about.content);
  const stats = about.statistics
    .filter((stat) => stat.value)
    .map((stat, index) => ({ ...stat, Icon: STAT_ICONS[index], accent: accentAt(index) }));

  const showTitle = settings.showTitle && hero.title;
  const showStats = settings.showStatistics && stats.length > 0;
  const showContent = settings.showContent && paragraphs.length > 0;

  return (
    <section id="about" aria-label="About" className="hero-glow pb-20 pt-28 md:pb-32 md:pt-40">
      <div className="container-p">
        <div className="reveal">
          {showTitle ? (
            <h1 className="heading-accent text-gradient-primary mb-5 text-3xl font-extrabold leading-tight">
              {hero.title}
            </h1>
          ) : (
            <h1 className="sr-only">{label}</h1>
          )}

          {settings.showHeadline && hero.headline && (
            <p className="mb-6 inline-block max-w-full break-words rounded-lg border border-slate-700 bg-surface-hover/80 px-4 py-2 text-sm font-semibold text-amber-300">
              {hero.headline}
            </p>
          )}

          {(showContent || showStats) && (
            <div className="mb-8 flex flex-col gap-6 lg:flex-row">
              {showContent && (
                <div className="flex-1 rounded-2xl bg-gradient-to-br from-amber-500/50 via-orange-500/30 to-rose-500/50 p-[1px] shadow-lg shadow-amber-500/10">
                  <div className="h-full rounded-2xl bg-surface-deep/95 p-6 pr-3 backdrop-blur-sm">
                    <div className="thin-scrollbar max-h-[26rem] space-y-4 overflow-y-auto pr-2 text-lg leading-relaxed text-slate-300">
                      {paragraphs.map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {showStats && (
                <dl className="grid w-full grid-cols-1 gap-3 lg:w-72">
                  {stats.map(({ id, label, value, Icon, accent }) => (
                    <div
                      key={id}
                      className="card-shine flex min-h-[60px] items-center gap-4 rounded-xl border border-slate-800 bg-surface p-4 transition hover:border-slate-600 hover:bg-surface-hover"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${accent.bg}`}
                      >
                        <Icon className={`h-5 w-5 ${accent.text}`} strokeWidth={1.8} />
                      </div>
                      <div>
                        <dt className="text-sm text-slate-400">{label}</dt>
                        <dd className="text-gradient-primary text-2xl font-bold">{value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}

          {((settings.showButtons && (featured || showContact)) || resume) && (
            <div className="mb-10 flex flex-wrap gap-4">
              {resume && (
                <div className="inline-flex overflow-hidden rounded-lg border border-amber-500/60">
                  <OpenDocumentButton
                    document={{ title: 'Resume', ...resume }}
                    className="inline-flex items-center px-6 py-3 font-medium text-amber-300 transition hover:bg-amber-500/10 hover:text-white"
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
              {settings.showButtons && (
                <>
                  {featured && (
                    <a
                      href={`#${featured.id}`}
                      className="btn-shine btn-gradient inline-flex items-center rounded-lg px-6 py-3 font-medium text-white transition hover:brightness-110"
                    >
                      View {featured.title.toLowerCase()}
                    </a>
                  )}
                  {showContact && (
                    <a
                      href="#contact"
                      className="btn-shine inline-flex items-center rounded-lg border border-orange-500/50 px-6 py-3 font-medium text-orange-300 transition hover:border-orange-400 hover:text-white"
                    >
                      Get in touch
                    </a>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
