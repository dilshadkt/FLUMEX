import { ButtonLink } from '@/components/ui/ButtonLink';
import { useCourses } from '@/features/courses/hooks';
import { pluralize } from '@/lib/format';
import { Clouds } from '../components/Clouds';
import { Avatar, Backdrop } from '../components/Photo';
import { HERO } from '../content';

function TrustPill() {
  const { data } = useCourses({ page: 1, limit: 1, upcoming: true });
  const label = data
    ? `${pluralize(data.total, 'course or workshop', 'courses and workshops')} open to join`
    : 'Courses and live workshops';

  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-white/55 py-1.5 pr-4 pl-1.5 text-sm text-slate-700 ring-1 ring-white/70 backdrop-blur">
      <span className="flex -space-x-2">
        {(
          [
            [1, 'woman-student-ml'],
            [2, 'man-student-md'],
            [3, 'woman-tech-m'],
          ] as const
        ).map(([id, fallback]) => (
          <Avatar key={id} id={id} fallback={fallback} eager className="size-7 ring-2 ring-white" />
        ))}
      </span>
      {label}
    </p>
  );
}

export function HeroSection() {
  return (
    <section
      id="home"
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash pt-36 sm:pt-40"
    >
      <Backdrop slot="sky-hero" eager fallback={<Clouds layout="hero" />} />
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
        <TrustPill />
        <h1
          id="hero-title"
          className="mt-6 font-display text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-ink sm:text-6xl lg:text-[4.1rem]"
        >
          {HERO.titleLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h1>
        <p className="mx-auto mt-6 max-w-lg text-[0.95rem] leading-relaxed text-slate-800">
          {HERO.description}
        </p>
        <ButtonLink to="/#courses" variant="dark" shape="pill" size="lg" className="mt-8">
          {HERO.cta}
        </ButtonLink>
      </div>

      {/* The group photo bleeds off the bottom of the hero, as in the design. */}
      <img
        src="/landing/hero-learners.webp"
        srcSet="/landing/hero-learners-900.webp 900w, /landing/hero-learners.webp 1635w"
        sizes="100vw"
        width={1635}
        height={962}
        alt="A group of smiling students taking a selfie together"
        fetchPriority="high"
        decoding="async"
        draggable={false}
        className="relative mx-auto mt-8 block h-auto w-full select-none pointer-events-none sm:-mt-10 lg:-mt-16"
      />
    </section>
  );
}
