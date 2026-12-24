import Link from 'next/link';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';

export default function NewsPostNotFound() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <div className="flex flex-col items-center justify-center py-32 px-4">
        <h1 className="text-2xl mb-4" style={{ fontFamily: 'Effra, Arial, sans-serif', fontWeight: 400 }}>
          News post not found
        </h1>
        <Link href="/newsfeed" className="text-[#DF0011] hover:underline" style={{ fontFamily: 'Effra, Arial, sans-serif' }}>
          ← Back to Newsfeed
        </Link>
      </div>
      <Footer />
    </div>
  );
}
