import Image from 'next/image';
import Link from 'next/link';
import FadeIn from '@/components/newsfeed/FadeIn';
import { formatUaeDate, isHtmlContent, plainTextToHtml, type NewsPost } from '@/lib/news';
import { sanitizeArticleHtml } from '@/lib/news-server';

const FONT = { fontFamily: 'Effra, Arial, sans-serif' };

/** Server-rendered article body: search engines get the full content in the initial HTML. */
export default function ArticleView({ post }: { post: NewsPost }) {
  const html = sanitizeArticleHtml(
    isHtmlContent(post) ? post.content : plainTextToHtml(post.content || '')
  );

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <FadeIn>
        <Link
          href="/newsfeed"
          className="inline-flex items-center gap-2 mb-8 text-[#DF0011] hover:underline"
          style={{ ...FONT, fontWeight: 400 }}
        >
          ← Back to Newsfeed
        </Link>

        <h1
          className="text-3xl lg:text-5xl mb-6"
          style={{ ...FONT, fontWeight: 400, color: '#000000', lineHeight: '120%' }}
        >
          {post.title}
        </h1>

        <div
          className="flex flex-wrap items-center gap-4 mb-8 pb-6 border-b border-gray-200"
          style={{ ...FONT, fontWeight: 400 }}
        >
          {post.published_at && (
            <time dateTime={post.published_at} style={{ color: '#666666', fontSize: '14px' }}>
              {formatUaeDate(post.published_at)}
            </time>
          )}
          {post.author && (
            <>
              <span style={{ color: '#999999' }}>•</span>
              <span style={{ color: '#666666', fontSize: '14px' }}>By {post.author}</span>
            </>
          )}
        </div>

        {post.image_url && (
          <figure className="mb-8">
            <div className="relative w-full" style={{ height: '400px' }}>
              <Image
                src={post.image_url}
                alt={post.image_alt || post.title}
                fill
                priority
                className="object-cover rounded-lg"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 896px"
              />
            </div>
          </figure>
        )}

        <div className="article-body" style={FONT} dangerouslySetInnerHTML={{ __html: html }} />
      </FadeIn>
    </article>
  );
}
