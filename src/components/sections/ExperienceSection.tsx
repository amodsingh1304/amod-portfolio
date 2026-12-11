import { sectionClass, sectionHeading } from '@/components/site/styles';
import { BriefcaseIcon } from '@/components/ui/icons';
import type { ExperienceItem } from '@/lib/content/schema';

export default function ExperienceSection({ items }: { items: ExperienceItem[] }) {
  return (
    <section id="experience" aria-labelledby="experience-heading" className={sectionClass}>
      <div className="container-p">
        <h2 id="experience-heading" className={`reveal ${sectionHeading}`}>
          Where I&apos;ve worked
        </h2>
        <div className="reveal relative">
          <div className="absolute bottom-0 left-5 top-2 w-0.5 bg-gradient-to-b from-amber-500/60 via-orange-500/40 to-slate-800" />
          <ol className="space-y-10">
            {items.map((job) => (
              <li key={job.id} className="relative pl-14">
                <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 shadow-lg shadow-amber-500/30 ring-4 ring-canvas">
                  <BriefcaseIcon className="h-5 w-5 text-white" />
                </span>
                <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h3 className="text-xl font-semibold">
                      {[job.position, job.company].filter(Boolean).join(', ')}
                    </h3>
                    {job.project && <p className="mt-1 text-sm text-amber-400">{job.project}</p>}
                  </div>
                  <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    {job.period || 'Present'}
                  </span>
                </div>
                {job.description.length > 0 && (
                  <ul className="mb-6 space-y-3">
                    {job.description.map((line, index) => (
                      <li key={index} className="flex items-start gap-3 text-slate-400">
                        <span aria-hidden="true" className="mt-1 text-amber-500">
                          {'>'}
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {job.technologies.length > 0 && (
                  <ul aria-label="Technologies" className="flex flex-wrap gap-2">
                    {job.technologies.map((tech, index) => (
                      <li
                        key={index}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300"
                      >
                        {tech}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
