/**
 * The home page is one long page; the header and footer jump to these sections.
 * Each `id` is set on the matching section element in `LandingPage`'s sections.
 */
export const LANDING_SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'courses', label: 'Courses' },
  { id: 'about', label: 'About' },
  { id: 'testimonials', label: 'Testimonials' },
] as const;

export type LandingSectionId = (typeof LANDING_SECTIONS)[number]['id'];

/** A link target that lands on a section of the home page, from any page. */
export function sectionPath(id: LandingSectionId): string {
  return `/#${id}`;
}
