import ContactForm from '@/components/site/ContactForm';
import { sectionClass, sectionHeading } from '@/components/site/styles';
import type { PortfolioContent } from '@/lib/content/schema';

type Props = {
  contact: PortfolioContent['contact'];
  settings: PortfolioContent['settings']['contact'];
  /** Whose inbox the contact form sends to. */
  username: string;
};

const socialLink =
  'card-shine inline-flex items-center justify-center rounded-xl border bg-surface/80 px-8 py-3 font-medium transition-all duration-300 hover:bg-surface-hover';

export default function ContactSection({ contact, settings, username }: Props) {
  const github = settings.showGithub && contact.github;
  const linkedin = settings.showLinkedin && contact.linkedin;
  const location = settings.showLocation && contact.location;

  return (
    <section id="contact" aria-labelledby="contact-heading" className={sectionClass}>
      <div className="container-p">
        <div className="reveal mb-12 max-w-2xl">
          <h2 id="contact-heading" className={sectionHeading}>
            Get In Touch
          </h2>
        </div>
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div className="reveal grid gap-4">
            {(github || linkedin) && (
              <div className="flex flex-wrap gap-3">
                {github && (
                  <a
                    href={github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${socialLink} border-orange-500/30 text-orange-300 hover:border-orange-500/60 hover:text-orange-200`}
                  >
                    GitHub
                  </a>
                )}
                {linkedin && (
                  <a
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${socialLink} border-rose-500/30 text-rose-300 hover:border-rose-500/60 hover:text-rose-200`}
                  >
                    LinkedIn
                  </a>
                )}
              </div>
            )}
            {location && (
              <div className="card-accent card-shine rounded-xl border border-slate-800 bg-surface p-5">
                <p className="mb-1 text-xs uppercase tracking-wide text-violet-400">Location</p>
                <p className="truncate text-sm font-medium text-slate-200">{location}</p>
              </div>
            )}
          </div>
          <div className="reveal w-full">
            {/* Only pass the address to the browser when it is meant to be shown. */}
            <ContactForm
              email={settings.showEmail && contact.email ? contact.email : null}
              username={username}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
