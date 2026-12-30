import { Introduction, ProfileActions, StatList, type Actions } from '@/components/sections/profile';
import type { PortfolioContent } from '@/lib/content/schema';
import { paragraphsOf } from '@/lib/content/view';

type Props = Actions & {
  hero: PortfolioContent['hero'];
  /** What to call them when the title is hidden. */
  label: string;
  about: PortfolioContent['about'];
  settings: PortfolioContent['settings']['hero'];
};

export default function AboutSection({ hero, label, about, settings, resume, featured, showContact }: Props) {
  const paragraphs = paragraphsOf(about.content);
  const stats = about.statistics.filter((stat) => stat.value);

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
            <p className="mb-6 w-fit max-w-full break-words rounded-lg border border-slate-700 bg-surface-hover/80 px-4 py-2 text-sm font-semibold text-amber-300">
              {hero.headline}
            </p>
          )}

          {(showContent || showStats) && (
            <div className="mb-8 flex flex-col gap-6 lg:flex-row">
              {showContent && <Introduction paragraphs={paragraphs} />}
              {showStats && <StatList stats={stats} className="w-full grid-cols-1 lg:w-72" />}
            </div>
          )}

          <ProfileActions
            resume={resume}
            featured={settings.showButtons ? featured : null}
            showContact={settings.showButtons && showContact}
            className="mb-10"
          />
        </div>
      </div>
    </section>
  );
}
