import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import ArticleView from '@/components/newsfeed/ArticleView';
import { getPublicPost } from '@/lib/news-server';
import { buildArticleJsonLd, buildArticleMetadata } from '@/lib/news-seo';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';

// Rendered per request so scheduled posts go live on time and edits show immediately.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

const loadPost = cache(async (slug: string) => getPublicPost(decodeURIComponent(slug)));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await loadPost(slug);
  if (!post) {
    return generateSEOMetadata({ title: 'News Post Not Found', noindex: true });
  }
  return buildArticleMetadata(post);
}

export default async function NewsPostPage({ params }: Props) {
  const { slug } = await params;
  const { post, redirectToSlug } = await loadPost(slug);

  if (redirectToSlug) permanentRedirect(`/newsfeed/${encodeURIComponent(redirectToSlug)}`);
  if (!post) notFound();

  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildArticleJsonLd(post)).replace(/</g, '\\u003c') }}
      />
      <Header />
      <ArticleView post={post} />
      <Footer />
    </div>
  );
}
