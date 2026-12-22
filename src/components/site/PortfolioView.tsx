import AboutSection from '@/components/sections/AboutSection';
import ContactSection from '@/components/sections/ContactSection';
import ExperienceSection from '@/components/sections/ExperienceSection';
import ProjectsSection from '@/components/sections/ProjectsSection';
import SiteFooter from '@/components/sections/SiteFooter';
import SkillsSection from '@/components/sections/SkillsSection';
import { DocumentViewerProvider } from '@/components/site/DocumentViewer';
import RevealOnScroll from '@/components/site/RevealOnScroll';
import SiteHeader from '@/components/site/SiteHeader';
import type { PortfolioContent } from '@/lib/content/schema';
import { initialsOf, navItemsOf, visibleResume } from '@/lib/content/view';

/** One person's portfolio page. Sections with nothing in them are left out. */
export default function PortfolioView({
  content,
  username,
}: {
  content: PortfolioContent;
  username: string;
}) {
  const visible = withoutEmptySections(content);
  const { hero, about, skills, experience, projects, contact, settings } = visible;
  const resume = visibleResume(visible);

  return (
    <DocumentViewerProvider>
      <SiteHeader
        name={hero.name}
        showName={settings.hero.showName && Boolean(hero.name)}
        logo={settings.hero.showLogo ? hero.logo || null : undefined}
        initials={initialsOf(hero.name)}
        navItems={navItemsOf(visible)}
        resume={resume && { title: 'Resume', ...resume }}
      />

      <main id="main" tabIndex={-1} className="min-h-screen bg-transparent text-slate-50 outline-none">
        {settings.showHero && (
          <AboutSection hero={hero} about={about} settings={settings.hero} resume={resume} />
        )}
        {settings.showSkills && <SkillsSection categories={skills.categories} />}
        {settings.showExperience && <ExperienceSection items={experience} />}
        {settings.showProjects && <ProjectsSection projects={projects} />}
        {settings.showContact && (
          <ContactSection contact={contact} settings={settings.contact} username={username} />
        )}
      </main>

      <SiteFooter name={hero.name} />
      <RevealOnScroll />
      <noscript>
        <style>{'.reveal{opacity:1;transform:none}'}</style>
      </noscript>
    </DocumentViewerProvider>
  );
}

/** Hidden items removed, and sections turned off when nothing in them is left to show. */
function withoutEmptySections(content: PortfolioContent): PortfolioContent {
  const categories = content.skills.categories.filter((item) => item.visible && item.skills.length > 0);
  const experience = content.experience.filter((item) => item.visible);
  const projects = content.projects.filter((item) => item.visible);
  const { contact, settings } = content;
  const hasContact = Boolean(contact.email || contact.github || contact.linkedin);

  return {
    ...content,
    skills: { categories },
    experience,
    projects,
    settings: {
      ...settings,
      showSkills: settings.showSkills && categories.length > 0,
      showExperience: settings.showExperience && experience.length > 0,
      showProjects: settings.showProjects && projects.length > 0,
      showContact: settings.showContact && hasContact,
    },
  };
}
