import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import ArticleView from '@/components/newsfeed/ArticleView';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/admin-session';
import { formatUaeDate, newsPath, newsStatus } from '@/lib/news';
import { getPostForAdmin } from '@/lib/news-server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } };

export default async function NewsPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!(await verifySessionToken(token))) redirect('/admin/login');

  const { id } = await params;
  const post = await getPostForAdmin(id);
  if (!post) notFound();

  const status = newsStatus(post);
  const label =
    status === 'draft'
      ? 'Draft: not visible on the website'
      : status === 'scheduled'
        ? `Scheduled: goes live ${formatUaeDate(post.published_at, true)} (UAE)`
        : 'Published';

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-50 bg-amber-100 border-b border-amber-300 text-amber-900 text-sm px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Preview</strong> · {label}
        </span>
        <span className="flex gap-4">
          {status === 'published' && (
            <Link href={newsPath(post)} className="underline" target="_blank">
              View live page
            </Link>
          )}
          <Link href="/admin/dashboard" className="underline">
            Back to dashboard
          </Link>
        </span>
      </div>
      <Header />
      <ArticleView post={post} />
      <Footer />
    </div>
  );
}
