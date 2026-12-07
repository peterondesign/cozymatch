/**
 * Shared ad & premium offer metadata consumed by both visual-system previews and the playable game.
 */

export interface AdThemePreview {
  id: string
  name: string
  bg: string
  water: string
  park: string
  road: string
  roadMinor: string
  route: string
  accent: string
  text: string
  voice: string
  quote: string
}

export interface SponsoredAd {
  id: string
  name: string
  subtitle: string
  tagline: string
  description: string
  ctaLabel: string
  badge: string
  url: string
  themes: AdThemePreview[]
}

export const GIRL_MAPS_AD: SponsoredAd = {
  id: 'girl-maps',
  name: 'Girl Maps',
  subtitle: 'Aesthetic Maps',
  tagline: 'Customize your drive & match your vibe',
  description: 'Switch your map style to match your mood with themes like Matcha, Cherry Girl & Lavender Dream, guided by personality-driven voices.',
  ctaLabel: 'Get on App Store',
  badge: 'Free · iPhone',
  url: 'https://apps.apple.com/us/app/girl-maps-aesthetic-maps/id6821719798',
  themes: [
    {
      id: 'matcha',
      name: 'Matcha',
      bg: '#eef4de',
      water: '#cfe6dc',
      park: '#cde0a7',
      road: '#ffffff',
      roadMinor: '#dfebc9',
      route: '#6b9436',
      accent: '#7ca942',
      text: '#34471b',
      voice: 'Calm',
      quote: '“Take a soft left by the tea garden — you’re right on time.”',
    },
    {
      id: 'cherry',
      name: 'Cherry Girl',
      bg: '#fdeef2',
      water: '#f8d4df',
      park: '#f7dce5',
      road: '#ffffff',
      roadMinor: '#f5d2dc',
      route: '#d94d72',
      accent: '#e26183',
      text: '#5e1d30',
      voice: 'Playful',
      quote: '“Turn right ahead, bestie — main character arrival in 2 mins!”',
    },
    {
      id: 'lavender',
      name: 'Lavender Dream',
      bg: '#f2edfb',
      water: '#dcd3f5',
      park: '#e4dbf8',
      road: '#ffffff',
      roadMinor: '#e3daf6',
      route: '#7d5cc6',
      accent: '#9072d4',
      text: '#392663',
      voice: 'Sassy',
      quote: '“Keep straight, darling. We do not miss exits in this car.”',
    },
    {
      id: 'butter',
      name: 'Butter Yellow',
      bg: '#fdf7df',
      water: '#e5efd6',
      park: '#f4e9b8',
      road: '#ffffff',
      roadMinor: '#f3e7bc',
      route: '#c9881c',
      accent: '#e0a02b',
      text: '#543912',
      voice: 'Playful',
      quote: '“Sunny skies ahead — take the next right to your café stop.”',
    },
    {
      id: 'baby-blue',
      name: 'Baby Blue',
      bg: '#eaf4fc',
      water: '#c8e3f8',
      park: '#d6ecf7',
      road: '#ffffff',
      roadMinor: '#d5e7f5',
      route: '#3a7ec2',
      accent: '#5497d8',
      text: '#1c3e61',
      voice: 'Calm',
      quote: '“Glide gently onto the bridge — smooth road all the way.”',
    },
  ],
}

export const PREMIUM_OFFER = {
  title: 'Cozy Matcha Premium',
  badge: 'Pro',
  headline: 'Unlock 30 premium interior and exterior decorations. No ads, forever',
  ctaLabel: 'Unlock Premium',
  checkoutUrl: 'https://checkout.bachs.io/pay/pl_23c5507ee271',
  perks: [
    {
      title: '30 Premium Decorations',
      detail: 'Curated interior & exterior pieces to craft your dream tea house',
    },
    {
      title: 'No Ads, Forever',
      detail: 'Enjoy uninterrupted cozy play and ad-free garden growth',
    },
    {
      title: 'One-Time Upgrade',
      detail: 'Keep every perk permanently across your café journey',
    },
  ],
} as const

export const REWARDED_AD_SECONDS = 30
