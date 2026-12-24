'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import HeroCtaButtons from '@/components/home/HeroCtaButtons';
import { HOME_HERO_IMAGES } from '@/lib/hero-images';

export default function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0);

  const heroImages = HOME_HERO_IMAGES;

  // Auto-slide functionality
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroImages.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [heroImages.length]);

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        .hero-text-1 {
          font-size: 25px;
        }
        @media (min-width: 640px) {
          .hero-text-1 {
            font-size: 30px;
          }
        }
        @media (min-width: 768px) {
          .hero-text-1 {
            font-size: 34px;
          }
        }
        @media (min-width: 1024px) {
          .hero-text-1 {
            font-size: 46px;
          }
        }
        .hero-text-2 {
          font-size: 32px;
          top: 36px;
        }
        @media (min-width: 640px) {
          .hero-text-2 {
            font-size: 40px;
            top: 42px;
          }
        }
        @media (min-width: 768px) {
          .hero-text-2 {
            font-size: 48px;
            top: 48px;
          }
        }
        @media (min-width: 1024px) {
          .hero-text-2 {
            font-size: 72px;
            top: 52px;
          }
        }
        .hero-text-3 {
          font-size: 48px;
          top: 72px;
        }
        @media (min-width: 640px) {
          .hero-text-3 {
            font-size: 62px;
            top: 80px;
          }
        }
        @media (min-width: 768px) {
          .hero-text-3 {
            font-size: 90px;
            top: 94px;
          }
        }
        @media (min-width: 1024px) {
          .hero-text-3 {
            font-size: 122px;
            top: 100px;
          }
        }
        .hero-vector {
          width: 52px;
          height: auto;
        }
        @media (min-width: 640px) {
          .hero-vector {
            width: 70px;
          }
        }
        @media (min-width: 768px) {
          .hero-vector {
            width: 88px;
          }
        }
        @media (min-width: 1024px) {
          .hero-vector {
            width: 106px;
            height: 82px;
          }
        }
      `}} />
      
      {/* Mobile View (below lg) - Previous Implementation */}
      <section 
        id="home"
        className="relative overflow-hidden w-full h-[400px] sm:h-[500px] md:h-[600px] lg:hidden"
        style={{ 
          width: '100%', 
          margin: 0,
          padding: 0
        }}
      >
        <div className="relative w-full h-[400px] sm:h-[500px] md:h-[600px]">
          {heroImages.map((image, index) => (
            <Image
              key={image.src}
              src={image.src}
              alt={image.alt}
              sizes="100vw"
              fill
              priority={index === 0}
              unoptimized={true}
              className="object-cover transition-opacity duration-500"
              style={{ 
                opacity: index === currentSlide ? 1 : 0,
                position: 'absolute'
              }}
            />
          ))}
          <div 
            className="absolute top-8 left-4 sm:top-12 sm:left-8 md:top-16 md:left-12 w-[calc(100%-2rem)] sm:w-[calc(100%-4rem)] md:w-[calc(100%-6rem)]"
            style={{ 
              minHeight: '200px'
            }}
          >
            {/* Top Left Corner Vector */}
            <motion.div
              className="hero-vector absolute"
              style={{ top: 0, left: 0 }}
              initial={{ opacity: 0, scale: 0.8, rotate: 45, x: '-50%', y: '-50%' }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0, x: '-50%', y: '-50%' }}
              viewport={{ once: false, amount: 0.1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            >
              <Image
                src="/vector/hero-vector.svg"
                alt="Hero Vector"
                width={96}
                height={75}
                className="hero-vector"
              />
            </motion.div>
            <div
              className="hero-text-1 absolute top-0 left-0 text-white"
              style={{
                fontFamily: 'Effra, Arial, sans-serif',
                fontWeight: 200,
              }}
            >
              For Every Load
            </div>
            <div
              className="hero-text-2 absolute left-0 text-white"
              style={{
                fontFamily: 'Effra, Arial, sans-serif',
                fontWeight: 500,
              }}
            >
              For Every
            </div>
            <div
              className="hero-text-3 absolute text-white left-0"
              style={{
                fontFamily: 'Effra, Arial, sans-serif',
                fontWeight: 600,
              }}
            >
              Land.
              {/* Bottom Right Corner Vector - positioned relative to text */}
              <motion.div
                className="hero-vector absolute"
                style={{ 
                  bottom: '6px', 
                  right: '-25px'
                }}
                initial={{ opacity: 0, scale: 0.8, rotate: -45, x: '25%', y: '25%' }}
                whileInView={{ opacity: 1, scale: 1, rotate: 0, x: '25%', y: '25%' }}
                viewport={{ once: false, amount: 0.1 }}
                transition={{ duration: 0.9, ease: 'easeOut', delay: 0.1 }}
              >
                <Image
                  src="/vector/hero-vector.svg"
                  alt="Hero Vector"
                  width={96}
                  height={75}
                  className="hero-vector"
                />
              </motion.div>
            </div>
          </div>
          
          {/* Navigation Dots */}
          <div 
            className="absolute bottom-0 left-0 right-0 flex flex-col items-center gap-3 px-4 sm:px-8 md:px-12 pb-4 sm:pb-6 z-10"
          >
            <HeroCtaButtons />
            <div className="flex justify-center items-center gap-2 w-full">
            {heroImages.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className="transition-all duration-300 rounded-full"
                style={{
                  width: index === currentSlide ? '12px' : '8px',
                  height: index === currentSlide ? '12px' : '8px',
                  background: index === currentSlide ? '#DF0011E5' : 'rgba(255, 255, 255, 0.5)',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
            </div>
          </div>
        </div>
      </section>

      {/* Desktop View (lg and above) - New Implementation */}
      <section id="home" className="hidden lg:flex relative h-[85vh] items-center justify-center bg-gradient-to-r from-gray-900 to-gray-700">
        {/* Background Image */}
        <div className="absolute inset-0 bg-black opacity-50"></div>
        {heroImages.map((slide, index) => (
          <div
            key={slide.src}
            role="img"
            aria-label={slide.alt}
            aria-hidden={index !== currentSlide}
            className={`absolute inset-0 bg-no-repeat transition-opacity duration-1000 ${index === currentSlide ? 'opacity-100' : 'opacity-0'}`}
            style={{
              backgroundImage: `url('${slide.src}')`,
              backgroundPosition: 'center 100%',
              backgroundSize: 'cover'
            }}
          ></div>
        ))}

        {/* Unified Overlay Layout */}
        <div className="absolute inset-0 z-10">
          <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-between py-8 sm:py-10 md:py-12">
            {/* Top Text */}
            <div className="text-left">
              <div 
                className="relative"
                style={{ 
                  minHeight: '200px'
                }}
              >
                {/* Top Left Corner Vector */}
                <motion.div
                  className="hero-vector absolute"
                  style={{ top: 0, left: 0 }}
                  initial={{ opacity: 0, scale: 0.8, rotate: 45, x: '-50%', y: '-50%' }}
                  whileInView={{ opacity: 1, scale: 1, rotate: 0, x: '-50%', y: '-50%' }}
                  viewport={{ once: false, amount: 0.1 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                >
                  <Image
                    src="/vector/hero-vector.svg"
                    alt="Hero Vector"
                    width={96}
                    height={75}
                    className="hero-vector"
                  />
                </motion.div>
                <div
                  className="hero-text-1 absolute top-0 left-0 text-white"
                  style={{
                    fontFamily: 'Effra, Arial, sans-serif',
                    fontWeight: 200,
                  }}
                >
                  For Every Load
                </div>
                <div
                  className="hero-text-2 absolute left-0 text-white"
                  style={{
                    fontFamily: 'Effra, Arial, sans-serif',
                    fontWeight: 500,
                  }}
                >
                  For Every
                </div>
                <div
                  className="hero-text-3 absolute text-white left-0"
                  style={{
                    fontFamily: 'Effra, Arial, sans-serif',
                    fontWeight: 600,
                  }}
                >
                  Land.
                  {/* Bottom Right Corner Vector - positioned relative to text */}
                  <motion.div
                    className="hero-vector absolute"
                    style={{ 
                      bottom: '6px', 
                      right: '-25px'
                    }}
                    initial={{ opacity: 0, scale: 0.8, rotate: -45, x: '25%', y: '25%' }}
                    whileInView={{ opacity: 1, scale: 1, rotate: 0, x: '25%', y: '25%' }}
                    viewport={{ once: false, amount: 0.1 }}
                    transition={{ duration: 0.9, ease: 'easeOut', delay: 0.1 }}
                  >
                    <Image
                      src="/vector/hero-vector.svg"
                      alt="Hero Vector"
                      width={96}
                      height={75}
                      className="hero-vector"
                    />
                  </motion.div>
                </div>
              </div>
            </div>

            {/* Bottom Area */}
            <div className="flex flex-col items-center gap-4 sm:gap-5 md:gap-6">
              <HeroCtaButtons />
              {/* Navigation Dots */}
              <div className="flex justify-center">
                <div className="flex gap-3">
                  {heroImages.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentSlide(index)}
                      className={`w-3 h-3 rounded-full transition-all duration-300 ${index === currentSlide ? 'bg-[#DF0011] w-8' : 'bg-white/50 hover:bg-white/80'}`}
                      aria-label={`Go to slide ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}