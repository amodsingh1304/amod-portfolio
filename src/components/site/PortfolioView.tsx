import AboutSection from '@/components/sections/AboutSection';
import ContactSection from '@/components/sections/ContactSection';
import SectionBlock from '@/components/sections/SectionBlock';
import SiteFooter from '@/components/sections/SiteFooter';
import { DocumentViewerProvider } from '@/components/site/DocumentViewer';
import RevealOnScroll from '@/components/site/RevealOnScroll';
import SiteHeader from '@/components/site/SiteHeader';
import type { PortfolioContent } from '@/lib/content/schema';
import { sectionTitle, visibleSections } from '@/lib/content/sections';
import { hasContactDetails, initialsOf, navItemsOf, publicIdentity, visibleResume } from '@/lib/content/view';

/** One person's portfolio page. Sections with nothing in them are left out. */
export default function PortfolioView({
  content,
  username,
}: {
  content: PortfolioContent;
  username: string;
}) {
  const { hero, about, contact, settings } = content;
  const { name, label } = publicIdentity(content, username);
  const sections = visibleSections(content);
  const showContact = hasContactDetails(content);
  const resume = visibleResume(content);
  // The main button leads to their work, or to whatever comes first.
  const featured = sections.find(({ kind }) => kind === 'projects') ?? sections[0];

  return (
    <div data-page data-theme={content.theme}>
      <DocumentViewerProvider>
        <SiteHeader
          name={label}
          showName={Boolean(name)}
          logo={settings.hero.showLogo ? hero.logo || null : undefined}
          initials={initialsOf(label)}
          navItems={navItemsOf(content)}
          resume={resume && { title: 'Resume', ...resume }}
        />

        <main id="main" tabIndex={-1} className="min-h-screen bg-transparent text-slate-50 outline-none">
          {settings.showHero && (
            <AboutSection
              hero={hero}
              label={label}
              about={about}
              settings={settings.hero}
              resume={resume}
              featured={featured ? { id: featured.id, title: sectionTitle(featured) } : null}
              showContact={showContact}
            />
          )}
          {sections.map((section) => (
            <SectionBlock key={section.id} section={section} />
          ))}
          {showContact && (
            <ContactSection contact={contact} settings={settings.contact} username={username} />
          )}
        </main>

        <SiteFooter name={label} username={username} />
        <RevealOnScroll />
        <noscript>
          <style>{'.reveal{opacity:1;transform:none}'}</style>
        </noscript>
      </DocumentViewerProvider>
    </div>
  );
}
