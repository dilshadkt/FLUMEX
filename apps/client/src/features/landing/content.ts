import type { ArtName } from './art';
import type { AvatarId, SlotName } from './slots';

/**
 * Landing page copy. Everything here describes what Flumex actually does; the one exception is
 * TESTIMONIALS, which are sample stories to be replaced with real, consented learner quotes
 * before launch.
 */

export const HERO = {
  titleLines: ['Learn Smarter. Grow Faster.', 'Succeed Anywhere.'],
  description:
    'Practical, industry-ready courses and live workshops taught by working experts. Learn at your own pace, or book a seat and learn live.',
  cta: 'Explore courses',
};

/** Shown in the marquee where the design has partner logos: topics, not partnerships. */
export const TOPICS = [
  'React',
  'TypeScript',
  'Node.js',
  'System Design',
  'Machine Learning',
  'Data Visualization',
  'UX Writing',
  'Git & GitHub',
  'API Security',
] as const;

export const STATS = [
  {
    value: '15 min',
    label: 'Seat hold',
    description: 'Your seat is reserved the moment you book, so nobody takes it while you pay.',
  },
  {
    value: '2',
    label: 'Ways to learn',
    description:
      'Self-paced courses for steady progress and live workshops for focused, hands-on days.',
  },
] as const;

export const STATS_ASIDE = [
  'Work on practical exercises and projects designed to reinforce skills and build confidence.',
  'Every payment is verified on our server before a booking is confirmed, never just in the browser.',
] as const;

export interface PillarCard {
  slot: SlotName;
  eyebrow: string;
  title: string;
  art: [ArtName, ArtName];
  /** Two tile backgrounds for the tilted art collage. */
  tiles: [string, string];
}

export const PILLARS: PillarCard[] = [
  {
    slot: 'pillar-courses',
    eyebrow: 'Build your foundation',
    title: 'Courses',
    art: ['books', 'student-m'],
    tiles: ['from-rose-100 to-amber-50', 'from-sky-100 to-indigo-50'],
  },
  {
    slot: 'pillar-workshops',
    eyebrow: 'Apply what you learn',
    title: 'Workshops',
    art: ['laptop', 'rocket'],
    tiles: ['from-emerald-100 to-sky-100', 'from-sky-200 to-blue-50'],
  },
  {
    slot: 'pillar-progress',
    eyebrow: 'See your improvement',
    title: 'Progress',
    art: ['bulb', 'bar-chart'],
    tiles: ['from-amber-200 to-yellow-100', 'from-rose-300 to-red-200'],
  },
  {
    slot: 'pillar-outcomes',
    eyebrow: 'Grow without limits',
    title: 'Outcomes',
    art: ['trophy', 'grad-cap'],
    tiles: ['from-slate-700 to-slate-900', 'from-fuchsia-200 to-cyan-100'],
  },
];

export interface Testimonial {
  headline: string;
  quote: string;
  name: string;
  role: string;
  avatar: ArtName;
  avatarId: AvatarId;
}

/** Sample stories (see the note at the top of this file). */
export const TESTIMONIALS: Testimonial[] = [
  {
    headline: 'I finally feel confident applying what I learn.',
    quote:
      'The lessons are clear, practical and easy to follow. I used what I learned at work the same week.',
    name: 'Ananya',
    role: 'React course learner',
    avatar: 'woman-student-ml',
    avatarId: 1,
  },
  {
    headline: '“Flumex helped me build real skills, not just theory.”',
    quote:
      'The workshop was hands-on from the first hour. Booking took a minute and my seat was held while I paid.',
    name: 'Rohan',
    role: 'Workshop attendee',
    avatar: 'man-student-md',
    avatarId: 2,
  },
  {
    headline: 'This changed how I learn online.',
    quote:
      'Small, focused sessions with real projects. I can see what is next and what I have already done.',
    name: 'Fatima',
    role: 'Data visualization learner',
    avatar: 'woman-tech-m',
    avatarId: 3,
  },
];

export const STEPS = [
  {
    title: 'Real-world focused learning',
    description:
      'Learn by doing, with hands-on lessons, real examples and projects that reflect real industry challenges.',
    cta: 'Browse courses',
  },
  {
    title: 'Flexible, self-paced growth',
    description:
      'Learn anytime, anywhere. Move at your own speed without pressure, deadlines or unnecessary complexity.',
    cta: 'Find a workshop',
  },
] as const;

export const PHILOSOPHY = [
  {
    slot: 'brain-fluffy',
    art: 'brain',
    title: 'Learn by doing',
    description: 'Hands-on lessons and real-world projects help you apply skills immediately.',
    cta: 'Browse courses',
  },
  {
    slot: 'progress-steps',
    art: 'flag',
    title: 'Progress that’s clear',
    description: 'Track every booking and payment in one place, and move forward with purpose.',
    cta: 'Get started',
  },
] as const satisfies readonly {
  slot: SlotName;
  art: ArtName;
  title: string;
  description: string;
  cta: string;
}[];
