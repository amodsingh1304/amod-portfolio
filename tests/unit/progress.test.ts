import { describe, expect, it } from 'vitest';
import { starterContent } from '@/lib/content/defaults';
import { stepsFor } from '@/lib/content/progress';
import { parseContent } from '@/lib/content/schema';
import { emptyItem } from '@/lib/content/sections';
import { publicIdentity, summaryOf } from '@/lib/content/view';

const start = starterContent('Priya', 'doctor');
const left = (content: typeof start) =>
  stepsFor(content)
    .filter((step) => !step.done)
    .map((step) => step.id);

describe('next steps', () => {
  it('lists everything a new portfolio is missing, with its sections', () => {
    expect(left(start)).toEqual([
      'photo',
      'title',
      'about',
      ...start.sections.map(({ id }) => id),
      'contact',
    ]);
  });

  it('counts a section once it has a real entry, and drops what is hidden', () => {
    const [first, second, ...others] = start.sections;
    const content = {
      ...start,
      sections: [
        { ...first, items: [{ ...emptyItem(), tags: ['Dentistry'] }] },
        { ...second, items: [emptyItem()] },
        ...others.map((section) => ({ ...section, visible: false })),
      ],
      settings: { ...start.settings, showContact: false, showHero: false },
    };
    expect(left(content)).toEqual(['photo', second.id]);
  });
});

describe('hidden details', () => {
  const parse = (settings: object) => {
    const result = parseContent({
      hero: { name: 'Priya', title: 'Dentist', headline: 'Kind care' },
      about: { content: 'About me.' },
      settings,
    });
    return result.data!;
  };

  it('are left out of the page title and description', () => {
    const content = parse({ hero: { showName: false, showTitle: false, showContent: false } });
    expect(publicIdentity(content, 'priya')).toMatchObject({ name: '', title: '', label: 'priya' });
    expect(summaryOf(content)).toBe('Kind care');
    expect(summaryOf(parse({ showHero: false }))).toBe('');
  });
});

describe('designs', () => {
  it('default to classic, for portfolios saved before there were others', () => {
    expect(parseContent({}).data?.design).toBe('classic');
    expect(parseContent({ design: 'side' }).data?.design).toBe('side');
    expect(parseContent({ design: 'nonsense' }).success).toBe(false);
  });
});

describe('themes', () => {
  it('default to sunset, for portfolios saved before there were themes', () => {
    expect(parseContent({}).data?.theme).toBe('sunset');
    expect(parseContent({ theme: 'ocean' }).data?.theme).toBe('ocean');
    expect(parseContent({ theme: 'x"]{}' }).success).toBe(false);
  });
});
