import type { SectionKind } from '@/lib/content/schema';

export type TabIconName = SectionKind | 'sections' | 'design' | 'about' | 'resume' | 'contact' | 'settings';

const BLOCKS = 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z';

const PATHS: Partial<Record<TabIconName, string>> = {
  sections: 'M4 5h16M4 12h16M4 19h16',
  design: 'M12 3c4 4.5 6 7.5 6 10.5a6 6 0 0 1-12 0C6 10.5 8 7.5 12 3z',
  about: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  skills: 'm12 3 2.6 5.7 6.200.7-4.6 4.200 1.300 6.100L12 16.6 6.5 19.7l1.300-6.100L3.200 9.400l6.200-.7z',
  experience: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  education: 'M12 4 1 9l11 5 11-5zM5 11v5c0 1.5 3 3.5 7 3.5s7-2 7-3.5v-5',
  resume: 'M6 2h8l5 5v15H6zM14 2v5h5M9 13h6M9 17h6',
  settings:
    'M4 7h9M19 7h1M4 17h1M11 17h9M16 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  contact: 'M3 5h18v14H3zM3 6l9 7 9-7',
};

/** The small picture beside a dashboard tab. */
export default function TabIcon({ name, className }: { name: TabIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[name] ?? BLOCKS} />
    </svg>
  );
}
