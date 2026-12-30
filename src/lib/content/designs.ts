// How a portfolio page is arranged. Colours are separate: every design works with every theme.

export const DESIGN_IDS = ['classic', 'side', 'spotlight'] as const;
export type Design = (typeof DESIGN_IDS)[number];

export const DESIGNS: Record<Design, { label: string; hint: string }> = {
  classic: { label: 'Classic', hint: 'Menu on top, your introduction first' },
  side: { label: 'Side profile', hint: 'Photo and menu stay at the side' },
  spotlight: { label: 'Spotlight', hint: 'A big photo in the middle' },
};
