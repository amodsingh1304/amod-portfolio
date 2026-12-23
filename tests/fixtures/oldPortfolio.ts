/** A portfolio in the shape stored before sections became flexible. Used only by tests. */
export const oldPortfolio = {
  hero: { name: 'Test Person', title: 'Tester', headline: 'Checks things.', logo: '' },
  about: {
    content: 'First paragraph.\n\nSecond paragraph.',
    statistics: { years: '3', projects: '4+', technologies: '15+', satisfaction: '100%' },
  },
  skills: {
    categories: [
      { title: 'Languages', skills: ['Java', 'SQL'] },
      { title: 'Tools', skills: ['Git'] },
    ],
  },
  experience: [
    {
      company: 'Example Ltd',
      position: 'Tester',
      project: 'Checkout',
      period: '2023 — Present',
      description: ['Wrote tests', 'Fixed bugs'],
      technologies: ['Java'],
    },
  ],
  projects: [
    {
      title: 'Project one',
      description: 'The first project.',
      features: ['Fast', 'Small'],
      technologies: ['SQL'],
      link: 'https://example.com/one',
    },
    { title: 'Project two', description: 'The second.', features: [], technologies: [] },
  ],
  contact: { email: 'person@example.com', location: 'Pune', github: '', linkedin: '' },
};
