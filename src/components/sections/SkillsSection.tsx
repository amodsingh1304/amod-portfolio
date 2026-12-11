import { accentAt, sectionClass, sectionHeading, tag } from '@/components/site/styles';
import { LayersIcon } from '@/components/ui/icons';
import type { SkillCategory } from '@/lib/content/schema';

export default function SkillsSection({ categories }: { categories: SkillCategory[] }) {
  return (
    <section id="skills" aria-labelledby="skills-heading" className={sectionClass}>
      <div className="container-p">
        <div className="reveal mb-12 max-w-2xl">
          <h2 id="skills-heading" className={sectionHeading}>
            TECHNICAL SKILLS
          </h2>
          <p className="text-lg font-medium leading-relaxed text-slate-300">
            Technologies I use to build reliable, scalable solutions.
          </p>
        </div>
        <ul className="reveal grid overflow-hidden rounded-2xl border border-slate-800 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => {
            const accent = accentAt(index);
            return (
              <li
                key={category.id}
                className="card-accent card-shine group border-b border-r border-slate-800 bg-surface p-6 transition-all duration-300 last:border-r-0 hover:border-amber-500/30 hover:bg-surface-hover"
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${accent.bg}`}>
                    <LayersIcon className={`h-6 w-6 ${accent.text}`} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-lg font-semibold transition-colors group-hover:text-amber-300">
                    {category.title}
                  </h3>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {category.skills.map((skill, index) => (
                    <li key={index} className={tag}>
                      {skill}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
