import { TOPICS } from '../content';

/** Where the design shows partner logos, a slow marquee of the topics taught on Flumex. */
export function TopicsMarquee() {
  // Rendered twice so the strip loops without a gap; the copy is hidden from screen readers.
  const strip = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-16 pr-16">
      {TOPICS.map((topic) => (
        <li
          key={topic}
          className="font-display text-2xl font-semibold whitespace-nowrap text-slate-400 sm:text-3xl"
        >
          {topic}
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="topics-title" className="bg-white py-16">
      <h2 id="topics-title" className="text-center font-display text-base text-slate-600">
        Topics you can learn
      </h2>
      <div className="mt-8 overflow-hidden mask-x-from-85% mask-x-to-100% bg-slate-50/60 py-6">
        <div className="flex w-max animate-marquee motion-reduce:animate-none">
          {strip(false)}
          {strip(true)}
        </div>
      </div>
    </section>
  );
}
