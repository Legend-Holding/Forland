import 'server-only';
import type { Metadata } from 'next';
import { generateMetadata as generateSEOMetadata, siteConfig } from '@/lib/seo';
import { newsPath, type NewsPost } from '@/lib/news';

export function articleUrl(post: NewsPost): string {
  return `${siteConfig.url}${newsPath(post)}`;
}

function absolute(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return url.startsWith('/') ? `${siteConfig.url}${url}` : url;
}

export function buildArticleMetadata(post: NewsPost): Metadata {
  const title = post.seo_title || post.title;
  const description = post.seo_description || post.excerpt || '';
  const canonical = post.canonical_url || articleUrl(post);
  const ogTitle = post.og_title || title;
  const ogDescription = post.og_description || description;
  const ogImage = absolute(post.og_image || post.image_url);
  const keywords = (post.seo_keywords || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  const base = generateSEOMetadata({
    title,
    description,
    keywords,
    image: ogImage,
    url: canonical,
    type: 'article',
    noindex: Boolean(post.noindex),
  });

  return {
    ...base,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      locale: siteConfig.locale,
      siteName: siteConfig.name,
      url: canonical,
      title: ogTitle,
      description: ogDescription,
      publishedTime: post.published_at || undefined,
      modifiedTime: post.updated_at || post.published_at || undefined,
      authors: post.author ? [post.author] : undefined,
      images: ogImage ? [{ url: ogImage, alt: post.image_alt || ogTitle }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export function buildArticleJsonLd(post: NewsPost) {
  const image = absolute(post.og_image || post.image_url);
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: (post.seo_title || post.title).slice(0, 110),
    description: post.seo_description || post.excerpt || undefined,
    image: image ? [image] : undefined,
    datePublished: post.published_at || post.created_at,
    dateModified: post.updated_at || post.published_at || post.created_at,
    author: { '@type': post.author ? 'Person' : 'Organization', name: post.author || siteConfig.name },
    publisher: {
      '@type': 'Organization',
      name: siteConfig.name,
      logo: { '@type': 'ImageObject', url: `${siteConfig.url}/logo/header-logo.svg` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': post.canonical_url || articleUrl(post) },
  };
}
