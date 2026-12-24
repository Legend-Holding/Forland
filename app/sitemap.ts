import { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/seo';
import { getPublishedPosts } from '@/lib/news-server';
import { newsPath } from '@/lib/news';

// Generated per request so new, edited and scheduled articles appear automatically.
export const dynamic = 'force-dynamic';

async function articleEntries(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  try {
    const posts = await getPublishedPosts();
    return posts
      // Skip noindex posts and posts whose canonical points to another URL.
      .filter((p) => !p.noindex && (!p.canonical_url || p.canonical_url === `${baseUrl}${newsPath(p)}`))
      .map((p) => ({
        url: `${baseUrl}${newsPath(p)}`,
        lastModified: new Date(p.updated_at || p.published_at || p.created_at),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
        ...(p.image_url ? { images: [p.image_url.startsWith('/') ? `${baseUrl}${p.image_url}` : p.image_url] } : {}),
      }));
  } catch (e) {
    console.error('sitemap: failed to load news posts', e);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url;
  const currentDate = new Date();

  // Static pages with their priorities and change frequencies
  const routes = [
    {
      url: baseUrl,
      lastModified: currentDate,
      changeFrequency: 'weekly' as const,
      priority: 1.0,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: currentDate,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/products/h7`,
      lastModified: currentDate,
      changeFrequency: 'monthly' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/products/l5`,
      lastModified: currentDate,
      changeFrequency: 'monthly' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/test-drive`,
      lastModified: currentDate,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/request-quote`,
      lastModified: currentDate,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/get-in-touch`,
      lastModified: currentDate,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    },
    {
      url: `${baseUrl}/service`,
      lastModified: currentDate,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/newsfeed`,
      lastModified: currentDate,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    },
  ];

  return [...routes, ...(await articleEntries(baseUrl))];
}

