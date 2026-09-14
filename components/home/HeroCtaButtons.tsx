'use client';

import Link from 'next/link';

export default function HeroCtaButtons({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-center gap-3 ${className}`}>
      <Link
        href="/test-drive"
        className="relative overflow-hidden group inline-flex items-center justify-center px-5 py-2.5 lg:px-8 lg:py-3 text-white text-sm lg:text-base rounded-lg"
        style={{
          fontFamily: 'Effra, Arial, sans-serif',
          fontWeight: 400,
          background: 'linear-gradient(90deg, #000000 0%, #910000 100%)',
        }}
      >
        <span
          className="absolute inset-0 bg-[#DF0011] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
          style={{ borderRadius: '7px' }}
        />
        <span className="relative z-10">Test Drive</span>
      </Link>
      <Link
        href="/request-quote"
        className="relative overflow-hidden group inline-flex items-center justify-center px-5 py-2.5 lg:px-8 lg:py-3 text-white text-sm lg:text-base rounded-lg border border-white"
        style={{
          fontFamily: 'Effra, Arial, sans-serif',
          fontWeight: 400,
        }}
      >
        <span
          className="absolute inset-0 bg-[#DF0011] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
          style={{ borderRadius: '7px' }}
        />
        <span className="relative z-10">Request a Quote</span>
      </Link>
    </div>
  );
}
