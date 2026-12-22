import { ImageResponse } from 'next/og';
import { initialsOf } from '@/lib/content/view';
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
  const hero = portfolio?.content.hero ?? { name: '', title: '', headline: '' };
  const name = hero.name || (portfolio ? username : 'Portfolio');

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px',
        background: 'linear-gradient(135deg, #0d080b 0%, #1a0f12 45%, #231116 75%, #120c09 100%)',
        color: '#f1f5f9',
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
          background: 'linear-gradient(135deg, #f59e0b, #f97316, #f43f5e)',
          fontSize: 52,
          fontWeight: 700,
          marginBottom: 48,
        }}
      >
        {initialsOf(name)}
      </div>
      <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: '-0.02em' }}>{name}</div>
      {hero.title && <div style={{ fontSize: 36, color: '#fbbf24', marginTop: 20 }}>{hero.title}</div>}
      {hero.headline && <div style={{ fontSize: 28, color: '#a8a29e', marginTop: 28 }}>{hero.headline}</div>}
    </div>,
    size,
  );
}
