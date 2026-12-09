/**
 * Image slots. Drop a file named after a slot into `./assets` (webp, png, jpg or avif) and it
 * replaces the placeholder art in that spot; with no file the built-in art is shown. The prompts
 * and sizes for each slot are in `assets/README.md`.
 */
export type AvatarId = 1 | 2 | 3 | 4 | 5 | 6;

export type SlotName =
  | 'sky-hero'
  | 'sky-clouds'
  | 'character-standing'
  | 'pillar-courses'
  | 'pillar-workshops'
  | 'pillar-progress'
  | 'pillar-outcomes'
  | 'hill-student'
  | 'course-web'
  | 'course-ai'
  | 'course-data'
  | 'course-design'
  | 'course-backend'
  | 'course-systems'
  | 'bolt-orange'
  | 'bolt-blue'
  | 'brain-fluffy'
  | 'progress-steps'
  | 'footer-scene'
  | `avatar-${AvatarId}`;

const files = import.meta.glob<string>('./assets/*.{webp,png,jpg,jpeg,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const urlsByName = new Map<string, string>(
  Object.entries(files).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, ''),
    url,
  ]),
);

/** The URL of the supplied image for a slot, or undefined when none has been added. */
export function slotUrl(name: SlotName): string | undefined {
  return urlsByName.get(name);
}
