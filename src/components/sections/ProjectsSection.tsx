import { OpenDocumentButton } from '@/components/site/DocumentViewer';
import { outlineButton, sectionClass, sectionHeading, tag } from '@/components/site/styles';
import type { Project } from '@/lib/content/schema';

export default function ProjectsSection({ projects }: { projects: Project[] }) {
  return (
    <section id="projects" aria-labelledby="projects-heading" className={sectionClass}>
      <div className="container-p">
        <h2 id="projects-heading" className={`reveal ${sectionHeading}`}>
          Featured Projects
        </h2>
        <ul className="reveal grid gap-6 md:grid-cols-2">
          {projects.map((project) => (
            <li
              key={project.id}
              className="card-accent card-shine group rounded-2xl border border-amber-500/30 bg-surface p-6 shadow-glow transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/70 hover:shadow-glow-strong"
            >
              <h3 className="mb-3 text-xl font-semibold transition-colors group-hover:text-amber-300">
                {project.title}
              </h3>
              {project.description && (
                <p className="mb-5 text-base leading-relaxed text-slate-300 transition-colors group-hover:text-slate-200">
                  {project.description}
                </p>
              )}
              {project.features.length > 0 && (
                <ul className="mb-6 space-y-3">
                  {project.features.map((feature, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 text-sm text-slate-300 transition-colors group-hover:text-slate-200"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 text-amber-400 transition-colors group-hover:text-amber-300"
                      >
                        ›
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              )}
              {project.technologies.length > 0 && (
                <ul aria-label="Technologies" className="flex flex-wrap gap-2">
                  {project.technologies.map((tech, index) => (
                    <li key={index} className={tag}>
                      {tech}
                    </li>
                  ))}
                </ul>
              )}
              {(project.link || project.document.url) && (
                <div className="relative z-10 mt-5 flex flex-wrap gap-3">
                  {project.link && (
                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={outlineButton}
                    >
                      Project link <span aria-hidden="true">↗</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                  {project.document.url && (
                    <OpenDocumentButton
                      document={{ title: project.title, ...project.document }}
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
      </div>
    </section>
  );
}
