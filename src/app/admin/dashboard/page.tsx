import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminDashboard from '@/components/admin/AdminDashboard';
import type { PortfolioContent } from '@/lib/content/schema';
import { readContent } from '@/lib/content/store';
import { isAuthenticated } from '@/lib/session';
import { getSupabase } from '@/lib/supabase';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  // The proxy already redirects signed-out visitors; this is the authoritative check.
  if (!isAuthenticated(await cookies())) redirect('/admin/login');

  let content: PortfolioContent;
  try {
    content = await readContent();
  } catch {
    // Never open the editor on fallback content: saving it would overwrite the real content.
    return (
      <main
        id="main"
        className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <h1 className="text-2xl font-semibold">Content could not be loaded</h1>
        <p className="max-w-md text-slate-400">
          The content store did not respond. Check the Supabase settings and server logs, then reload this
          page.
        </p>
      </main>
    );
  }

  return <AdminDashboard initialContent={content} uploadsEnabled={Boolean(getSupabase())} />;
}
