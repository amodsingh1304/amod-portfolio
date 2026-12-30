import type { ComponentProps, ReactNode } from 'react';
import AboutSection from '@/components/sections/AboutSection';
import AboutText from '@/components/sections/AboutText';
import ContactSection from '@/components/sections/ContactSection';
import ProfileHeading, { type Profile } from '@/components/sections/ProfileHeading';
import SectionBlock from '@/components/sections/SectionBlock';
import SiteFooter from '@/components/sections/SiteFooter';
import { DocumentViewerProvider } from '@/components/site/DocumentViewer';
import RevealOnScroll from '@/components/site/RevealOnScroll';
import SideMenu from '@/components/site/SideMenu';
import SiteHeader from '@/components/site/SiteHeader';
import { sectionHeading } from '@/components/site/styles';
import type { PortfolioContent } from '@/lib/content/schema';
import { sectionTitle, visibleSections } from '@/lib/content/sections';
import {
  hasContactDetails,
  initialsOf,
  navItemsOf,
  paragraphsOf,
  publicIdentity,
  visibleResume,
} from '@/lib/content/view';

const mainClass = 'min-h-screen bg-transparent text-slate-50 outline-none';

/** One person's portfolio page, in the design they chose. Sections with nothing in them are left out. */
export default function PortfolioView({
  content,
  username,
}: {
  content: PortfolioContent;
  username: string;
}) {
  const { hero, about, contact, settings } = content;
  const { name, title, headline, label } = publicIdentity(content, username);
  const sections = visibleSections(content);
  const showContact = hasContactDetails(content);
  const resume = visibleResume(content);
  // The main button leads to their work, or to whatever comes first.
  const featured = sections.find(({ kind }) => kind === 'projects') ?? sections[0];

  const photo = settings.hero.showLogo ? hero.logo || null : undefined;
  const navItems = navItemsOf(content);
  const header = {
    name: label,
    showName: Boolean(name),
    initials: initialsOf(label),
    navItems,
    resume: resume && { title: 'Resume', ...resume },
  };
  const rest = (
    <>
      {sections.map((section) => (
        <SectionBlock key={section.id} section={section} />
      ))}
      {showContact && <ContactSection contact={contact} settings={settings.contact} username={username} />}
    </>
  );
  const buttons = {
    resume,
    featured: featured ? { id: featured.id, title: sectionTitle(featured) } : null,
    showContact,
  };

  let page: ReactNode;
  if (content.design === 'classic') {
    page = (
      <>
        <SiteHeader {...header} logo={photo} />
        <main id="main" tabIndex={-1} className={mainClass}>
          {settings.showHero && (
            <AboutSection hero={hero} label={label} about={about} settings={settings.hero} {...buttons} />
          )}
          {rest}
        </main>
      </>
    );
  } else {
    // These show the person in large, so the bar on top needs only the name and the menu.
    const showButtons = settings.showHero && settings.hero.showButtons;
    const profile = {
      name,
      title,
      headline,
      label,
      photo,
      actions: {
        resume,
        featured: showButtons ? buttons.featured : null,
        showContact: showButtons && showContact,
      },
    };
    const paragraphs = settings.showHero && settings.hero.showContent ? paragraphsOf(about.content) : [];
    const stats =
      settings.showHero && settings.hero.showStatistics ? about.statistics.filter((stat) => stat.value) : [];
    const hasText = paragraphs.length > 0 || stats.length > 0;

    page =
      content.design === 'side' ? (
        <SideDesign
          header={{ ...header, navItems: navItems.filter(({ id }) => id !== 'about' || hasText) }}
          profile={profile}
        >
          {hasText && (
            <section id="about" aria-labelledby="about-heading" className="py-16 md:py-20">
              <div className="container-p">
                <h2 id="about-heading" className={sectionHeading}>
                  About
                </h2>
                <AboutText paragraphs={paragraphs} stats={stats} />
              </div>
            </section>
          )}
          {rest}
        </SideDesign>
      ) : (
        <>
          <SiteHeader {...header} logo={undefined} />
          <main id="main" tabIndex={-1} className={mainClass}>
            <section
              id={settings.showHero ? 'about' : undefined}
              aria-label="About"
              className="pb-16 md:pb-24"
            >
              <ProfileHeading profile={profile} large />
              {hasText && (
                <div className="container-p">
                  <AboutText paragraphs={paragraphs} stats={stats} centred />
                </div>
              )}
            </section>
            {rest}
          </main>
        </>
      );
  }

  return (
    <div data-page data-theme={content.theme} data-design={content.design}>
      <DocumentViewerProvider>
        {page}
        <SiteFooter name={label} username={username} />
        <RevealOnScroll />
        <noscript>
          <style>{'.reveal{opacity:1;transform:none}'}</style>
        </noscript>
      </DocumentViewerProvider>
    </div>
  );
}

/** The person at the side, always in view, on a wide window; above the rest on a smaller one. */
function SideDesign({
  header,
  profile,
  children,
}: {
  header: Omit<ComponentProps<typeof SiteHeader>, 'logo'>;
  profile: Profile;
  children: ReactNode;
}) {
  return (
    <>
      <div className="xl:hidden">
        <SiteHeader {...header} logo={undefined} />
      </div>
      <main id="main" tabIndex={-1} className={`${mainClass} xl:grid xl:grid-cols-[20rem_minmax(0,1fr)]`}>
        <div className="border-slate-800 bg-surface-deep [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:sticky xl:top-0 xl:h-dvh xl:overflow-y-auto xl:border-r">
          <ProfileHeading profile={profile} />
          <SideMenu items={header.navItems} />
        </div>
        <div className="min-w-0">{children}</div>
      </main>
    </>
  );
}
