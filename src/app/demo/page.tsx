import type { Metadata } from 'next';
import PortfolioView from '@/components/site/PortfolioView';
import { demoContent } from '@/lib/content/defaults';

export const metadata: Metadata = {
  title: 'Example portfolio',
  description: 'An example of a portfolio made with this site.',
  robots: { index: false },
};

export default function DemoPage() {
  return <PortfolioView content={demoContent()} username="demo" />;
}
