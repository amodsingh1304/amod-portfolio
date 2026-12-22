import type { ReactNode } from 'react';
import {
  CertificateList,
  DetailList,
  ProjectGrid,
  ServiceGrid,
  SkillGroups,
  TestimonialGrid,
  TextBlocks,
  Timeline,
} from '@/components/sections/layouts';
import { sectionClass, sectionHeading } from '@/components/site/styles';
import type { Section, SectionItem, SectionKind } from '@/lib/content/schema';
import { sectionTitle } from '@/lib/content/sections';

const LAYOUTS: Record<SectionKind, (props: { items: SectionItem[] }) => ReactNode> = {
  skills: SkillGroups,
  experience: ({ items }) => <Timeline items={items} variant="experience" />,
  education: ({ items }) => <Timeline items={items} variant="education" />,
  projects: ProjectGrid,
  services: ServiceGrid,
  testimonials: TestimonialGrid,
  certificates: CertificateList,
  details: DetailList,
  text: TextBlocks,
};

/** One section of a portfolio: its heading, optional introduction, and entries. */
export default function SectionBlock({ section }: { section: Section }) {
  const Layout = LAYOUTS[section.kind];
  const headingId = `${section.id}-heading`;
  return (
    <section id={section.id} aria-labelledby={headingId} className={sectionClass}>
      <div className="container-p">
        <div className="reveal mb-10">
          <h2 id={headingId} className={`${sectionHeading} break-words`}>
            {sectionTitle(section)}
          </h2>
          {section.intro && (
            <p className="max-w-2xl text-lg font-medium leading-relaxed text-slate-300">{section.intro}</p>
          )}
        </div>
        <Layout items={section.items} />
      </div>
    </section>
  );
}
