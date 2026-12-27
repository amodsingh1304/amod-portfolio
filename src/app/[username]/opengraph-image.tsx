import { ImageResponse } from 'next/og';
import { THEMES } from '@/lib/content/themes';
import { initialsOf, publicIdentity } from '@/lib/content/view';
import { getPublishedPortfolio } from '@/lib/portfolios';

export const alt = 'Portfolio preview';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export default async function OpengraphImage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const portfolio = await getPublishedPortfolio(username);
  const { label, title, headline } = portfolio
    ? publicIdentity(portfolio.content, username)
    : { label: 'Portfolio', title: '', headline: '' };
  const { page, swatch, light } = THEMES[portfolio?.content.theme ?? 'sunset'];

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px',
        background: `linear-gradient(135deg, ${page[0]} 0%, ${page[1]} 70%, ${page[2]} 100%)`,
        color: light ? '#101d42' : '#f1f5f9',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 120,
          height: 120,
          borderRadius: 28,
          background: `linear-gradient(135deg, ${swatch[0]}, ${swatch[1]})`,
          color: '#fff',
          fontSize: 52,
          fontWeight: 700,
          marginBottom: 48,
        }}
      >
        {initialsOf(label)}
      </div>
      <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: '-0.02em' }}>{label}</div>
      {title && <div style={{ fontSize: 36, color: swatch[2], marginTop: 20 }}>{title}</div>}
      {headline && (
        <div style={{ fontSize: 28, color: light ? '#475569' : '#a8a29e', marginTop: 28 }}>{headline}</div>
      )}
    </div>,
    size,
  );
}
