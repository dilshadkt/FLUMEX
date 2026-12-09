/**
 * 3D illustrations served from /public/landing (Fluent Emoji by Microsoft, MIT licence; see
 * public/landing/ATTRIBUTION.md). Referenced by name so a missing file is a type error.
 */
export const ART_NAMES = [
  'apple',
  'backpack',
  'bar-chart',
  'bolt',
  'books',
  'brain',
  'bulb',
  'calendar',
  'card',
  'chart',
  'check',
  'cool',
  'flag',
  'glow-star',
  'grad-cap',
  'laptop',
  'megaphone',
  'palette',
  'robot',
  'rocket',
  'seedling',
  'sparkles',
  'star',
  'thumbs-up',
  'ticket',
  'tree',
  'trophy',
  // People, in a range of skin tones.
  'student-m',
  'woman-student-ml',
  'man-student-md',
  'woman-tech-m',
  'man-tech-ml',
  'tech-d',
  'hand-up-ml',
  'woman-raise-m',
  'man-raise-md',
  'artist-m',
  'teacher-ml',
  'woman-teacher-m',
  'woman-artist-ml',
  'man-teacher-md',
] as const;

export type ArtName = (typeof ART_NAMES)[number];

/** Plain portraits without props, for avatars at small sizes. */
export const AVATARS: readonly ArtName[] = [
  'woman-raise-m',
  'man-raise-md',
  'hand-up-ml',
  'student-m',
  'woman-student-ml',
  'man-student-md',
];

export const PEOPLE: readonly ArtName[] = [
  'woman-tech-m',
  'man-student-md',
  'woman-student-ml',
  'man-tech-ml',
  'tech-d',
  'artist-m',
  'teacher-ml',
  'woman-teacher-m',
  'woman-artist-ml',
  'man-teacher-md',
  'student-m',
];

export function artSrc(name: ArtName): string {
  return `/landing/${name}.webp`;
}

/** A stable pick from a list for a given string, e.g. an avatar for an instructor's name. */
export function pickFor<T>(key: string, options: readonly T[]): T {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const picked = options[hash % options.length];
  if (picked === undefined) throw new Error('pickFor needs at least one option');
  return picked;
}
