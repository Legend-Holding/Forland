import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import NewsfeedHero from '@/components/newsfeed/NewsfeedHero';
import NewsList from '@/components/newsfeed/NewsList';
import { Metadata } from 'next';
import { generateMetadata as generateSEOMetadata } from '@/lib/seo';
import { getPublishedPosts } from '@/lib/news-server';
import type { NewsPost } from '@/lib/news';

// Per request, so scheduled posts appear on time without a redeploy.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = generateSEOMetadata({
  title: 'News & Updates - FORLAND UAE',
  description: 'Stay updated with the latest news, updates, and announcements from FORLAND UAE. Learn about new products, events, and developments in commercial vehicles.',
  keywords: [
    'FORLAND news',
    'FORLAND updates',
    'commercial vehicle news',
    'truck news UAE',
    'FORLAND announcements',
    'truck industry news',
    'FORLAND events',
    'commercial vehicle updates',
    'FORLAND latest news',
    'truck market news',
    'FORLAND promotions',
    'truck offers',
    'FORLAND deals',
  ],
  url: '/newsfeed',
});

export default async function NewsfeedPage() {
  let posts: NewsPost[] = [];
  try {
    posts = await getPublishedPosts();
  } catch (e) {
    console.error('Failed to load news posts', e);
  }

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <NewsfeedHero />
      <NewsList posts={posts} />
      <Footer />
    </div>
  );
}

