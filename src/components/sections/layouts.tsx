import { OpenDocumentButton } from '@/components/site/DocumentViewer';
import { accentAt, outlineButton, tag } from '@/components/site/styles';
import { AwardIcon, BriefcaseIcon, GraduationIcon, LayersIcon } from '@/components/ui/icons';
import type { SectionItem } from '@/lib/content/schema';
import { paragraphsOf } from '@/lib/content/view';

type Items = { items: SectionItem[] };

const card = 'card-accent card-shine group rounded-2xl border border-slate-800 bg-surface p-6';

function Tags({ values }: { values: string[] }) {
  if (values.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((value, index) => (
        <li key={index} className={tag}>
          {value}
        </li>
      ))}
    </ul>
  );
}

function Points({ values, className = '' }: { values: string[]; className?: string }) {
  if (values.length === 0) return null;
  return (
    <ul className={`space-y-3 ${className}`}>
      {values.map((value, index) => (
        <li key={index} className="flex items-start gap-3 text-slate-300">
          <span aria-hidden="true" className="text-amber-400">
            ›
          </span>
          <span className="min-w-0 break-words">{value}</span>
        </li>
      ))}
    </ul>
  );
}

function OutsideLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={outlineButton}>
      {children} <span aria-hidden="true">↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function SkillGroups({ items }: Items) {
  return (
    <ul className="reveal grid overflow-hidden rounded-2xl border border-slate-800 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => {
        const accent = accentAt(index);
        return (
          <li
            key={item.id}
            className="card-accent card-shine group border-b border-r border-slate-800 bg-surface p-6 transition-all duration-300 last:border-r-0 hover:border-amber-500/30 hover:bg-surface-hover"
          >
            {item.title && (
              <div className="mb-4 flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accent.bg}`}
                >
                  <LayersIcon className={`h-6 w-6 ${accent.text}`} strokeWidth={1.5} />
                </div>
                <h3 className="text-lg font-semibold transition-colors group-hover:text-amber-300">
                  {item.title}
                </h3>
              </div>
            )}
            <Tags values={item.tags} />
          </li>
        );
      })}
    </ul>
  );
}

export function Timeline({ items, variant }: Items & { variant: 'experience' | 'education' }) {
  const isJob = variant === 'experience';
  const Icon = isJob ? BriefcaseIcon : GraduationIcon;
  return (
    <div className="reveal relative">
      <div className="absolute bottom-0 left-5 top-2 w-0.5 bg-gradient-to-b from-amber-500/60 via-orange-500/40 to-slate-800" />
      <ol className="space-y-10">
        {items.map((item) => {
          const period = item.period || (isJob ? 'Present' : '');
          return (
            <li key={item.id} className="relative pl-14">
              <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 shadow-lg shadow-amber-500/30 ring-4 ring-canvas">
                <Icon className="h-5 w-5 text-white" />
              </span>
              <div className="mb-4 flex flex-col items-start gap-2 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <h3 className="break-words text-xl font-semibold">
                    {[item.title, item.subtitle].filter(Boolean).join(', ')}
                  </h3>
                  {item.detail && <p className="mt-1 text-sm text-amber-400">{item.detail}</p>}
                </div>
                {period && (
                  <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    {period}
                  </span>
                )}
              </div>
              <Points values={item.points} className="mb-6" />
              <Tags values={item.tags} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ProjectGrid({ items }: Items) {
  return (
    <ul className="reveal grid gap-6 md:grid-cols-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="card-accent card-shine group rounded-2xl border border-amber-500/30 bg-surface p-6 shadow-glow transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/70 hover:shadow-glow-strong"
        >
          {item.title && (
            <h3 className="mb-3 break-words text-xl font-semibold transition-colors group-hover:text-amber-300">
              {item.title}
            </h3>
          )}
          {item.text && (
            <p className="mb-5 whitespace-pre-line break-words text-base leading-relaxed text-slate-300">
              {item.text}
            </p>
          )}
          <Points values={item.points} className="mb-6 text-sm" />
          <Tags values={item.tags} />
          {(item.link || item.document.url) && (
            <div className="relative z-10 mt-5 flex flex-wrap gap-3">
              {item.link && <OutsideLink href={item.link}>Project link</OutsideLink>}
              {item.document.url && (
                <OpenDocumentButton
                  document={{ title: item.title || 'Details', ...item.document }}
                  className={outlineButton}
                >
                  View project details
                </OpenDocumentButton>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ServiceGrid({ items }: Items) {
  return (
    <ul className="reveal grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id} className={card}>
          {item.title && <h3 className="break-words text-xl font-semibold">{item.title}</h3>}
          {item.detail && <p className="mt-1 font-semibold text-amber-400">{item.detail}</p>}
          {item.text && (
            <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-slate-300">{item.text}</p>
          )}
          <Points values={item.points} className="mt-4 text-sm" />
        </li>
      ))}
    </ul>
  );
}

export function TestimonialGrid({ items }: Items) {
  return (
    <ul className="reveal grid gap-6 md:grid-cols-2">
      {items.map((item) => (
        <li key={item.id} className={card}>
          <figure>
            {item.text && (
              <blockquote className="whitespace-pre-line break-words text-lg leading-relaxed text-slate-200">
                “{item.text}”
              </blockquote>
            )}
            {(item.title || item.subtitle) && (
              <figcaption className="mt-4">
                {item.title && <span className="block font-semibold text-amber-300">{item.title}</span>}
                {item.subtitle && <span className="block text-sm text-slate-400">{item.subtitle}</span>}
              </figcaption>
            )}
          </figure>
        </li>
      ))}
    </ul>
  );
}

export function CertificateList({ items }: Items) {
  return (
    <ul className="reveal grid gap-4 md:grid-cols-2">
      {items.map((item, index) => {
        const accent = accentAt(index);
        return (
          <li key={item.id} className={`${card} flex items-start gap-4`}>
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${accent.bg}`}>
              <AwardIcon className={`h-5 w-5 ${accent.text}`} strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              {item.title && <h3 className="break-words text-lg font-semibold">{item.title}</h3>}
              {(item.subtitle || item.period) && (
                <p className="mt-1 text-sm text-slate-400">
                  {[item.subtitle, item.period].filter(Boolean).join(' · ')}
                </p>
              )}
              {item.link && (
                <div className="relative z-10 mt-3">
                  <OutsideLink href={item.link}>View</OutsideLink>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function DetailList({ items }: Items) {
  return (
    <dl className="reveal max-w-3xl divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-surface px-6">
      {items.map((item) => (
        <div key={item.id} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:gap-6">
          <dt className="break-words font-medium text-amber-300">{item.title}</dt>
          <dd className="whitespace-pre-line break-words text-slate-200">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TextBlocks({ items }: Items) {
  return (
    <div className="reveal max-w-3xl space-y-10">
      {items.map((item) => (
        <div key={item.id}>
          {item.title && <h3 className="mb-3 break-words text-xl font-semibold">{item.title}</h3>}
          <div className="space-y-4 text-lg leading-relaxed text-slate-300">
            {paragraphsOf(item.text).map((paragraph, index) => (
              <p key={index} className="break-words">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
