// Hero banner images, served from /public so the site has no third-party image CDN dependency.
// Source files: 2160x1080 WebP. To replace a banner, overwrite the file at the same path.

export interface HeroImage {
  src: string;
  alt: string;
}

export const H7_HERO_IMAGES: HeroImage[] = [
  { src: '/images/hero/h7-banner-1.webp', alt: 'White FORLAND H7 box truck driving on a wet highway at dusk' },
  { src: '/images/hero/h7-banner-2.webp', alt: 'White FORLAND H7 box truck on an open highway under a red sky' },
];

export const L5_HERO_IMAGES: HeroImage[] = [
  { src: '/images/hero/l5-banner-1.webp', alt: 'Red FORLAND L5 flatbed truck driving on a highway at sunset' },
  { src: '/images/hero/l5-banner-2.webp', alt: 'Red FORLAND L5 box truck on a curving road at sunset' },
];

// Homepage slider alternates H7 and L5.
export const HOME_HERO_IMAGES: HeroImage[] = [
  H7_HERO_IMAGES[0],
  L5_HERO_IMAGES[0],
  H7_HERO_IMAGES[1],
  L5_HERO_IMAGES[1],
];
