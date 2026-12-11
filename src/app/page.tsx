import type { Metadata } from 'next';
import AboutSection from '@/components/sections/AboutSection';
import ContactSection from '@/components/sections/ContactSection';
import ExperienceSection from '@/components/sections/ExperienceSection';
import ProjectsSection from '@/components/sections/ProjectsSection';
import SiteFooter from '@/components/sections/SiteFooter';
import SkillsSection from '@/components/sections/SkillsSection';
import { DocumentViewerProvider } from '@/components/site/DocumentViewer';
import RevealOnScroll from '@/components/site/RevealOnScroll';
import SiteHeader from '@/components/site/SiteHeader';
import { getPublishedContent } from '@/lib/content/store';
import { initialsOf, navItemsOf, summaryOf, visibleResume } from '@/lib/content/view';

// Rendered on the server and cached. Saving in the admin panel refreshes it immediately;
// this is only a safety net.
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPublishedContent();
  const { name, title } = content.hero;
  const pageTitle = [name, title].filter(Boolean).join(' — ') || 'Portfolio';
  const description = summaryOf(content);

  return {
    title: pageTitle,
    description,
    alternates: { canonical: '/' },
    openGraph: { type: 'profile', url: '/', title: pageTitle, description, siteName: name || undefined },
    twitter: { card: 'summary_large_image', title: pageTitle, description },
  };
}

export default async function HomePage() {
  const content = await getPublishedContent();
  const { hero, about, skills, experience, projects, contact, settings } = content;
  const resume = visibleResume(content);

  return (
    <DocumentViewerProvider>
      <SiteHeader
        name={hero.name}
        showName={settings.hero.showName && Boolean(hero.name)}
        logo={settings.hero.showLogo ? hero.logo || null : undefined}
        initials={initialsOf(hero.name)}
        navItems={navItemsOf(content)}
        resume={resume && { title: 'Resume', ...resume }}
      />

      <main id="main" tabIndex={-1} className="min-h-screen bg-transparent text-slate-50 outline-none">
        {settings.showHero && (
          <AboutSection hero={hero} about={about} settings={settings.hero} resume={resume} />
        )}
        {settings.showSkills && (
          <SkillsSection categories={skills.categories.filter((item) => item.visible)} />
        )}
        {settings.showExperience && <ExperienceSection items={experience.filter((item) => item.visible)} />}
        {settings.showProjects && <ProjectsSection projects={projects.filter((item) => item.visible)} />}
        {settings.showContact && <ContactSection contact={contact} settings={settings.contact} />}
      </main>

      <SiteFooter name={hero.name} />
      <RevealOnScroll />
      <noscript>
        <style>{'.reveal{opacity:1;transform:none}'}</style>
      </noscript>
    </DocumentViewerProvider>
  );
}
