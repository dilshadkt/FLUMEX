import { ButtonLink } from '@/components/ui/ButtonLink';
import { useCourses } from '@/features/courses/hooks';
import { pluralize } from '@/lib/format';
import { Art } from '../components/Art';
import { Clouds } from '../components/Clouds';
import { HERO } from '../content';

function TrustPill() {
  const { data } = useCourses({ page: 1, limit: 1, upcoming: true });
  const label = data
    ? `${pluralize(data.total, 'upcoming session')} open for booking`
    : 'Courses and live workshops';

  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-white/55 py-1.5 pr-4 pl-1.5 text-sm text-slate-700 ring-1 ring-white/70 backdrop-blur">
      <span className="flex -space-x-2">
        {(['woman-tech-m', 'man-student-md', 'artist-m'] as const).map((name) => (
          <span
            key={name}
            className="grid size-7 place-items-center rounded-full bg-sky-soft ring-2 ring-white"
          >
            <Art name={name} eager className="size-6" />
          </span>
        ))}
      </span>
      {label}
    </p>
  );
}

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash pt-36 sm:pt-40"
    >
      <Clouds layout="hero" />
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
        <p className="mx-auto mt-6 max-w-lg text-[0.95rem] leading-relaxed text-slate-700">
          {HERO.description}
        </p>
        <ButtonLink to="/courses" variant="dark" shape="pill" size="lg" className="mt-8">
          {HERO.cta}
        </ButtonLink>
      </div>

      {/* The group photo bleeds off the bottom of the hero, as in the design. */}
      <img
        src="/landing/hero-learners.webp"
        srcSet="/landing/hero-learners-900.webp 900w, /landing/hero-learners.webp 1635w"
        sizes="(min-width: 1440px) 1440px, 100vw"
        width={1635}
        height={962}
        alt="A group of smiling students taking a selfie together"
        fetchPriority="high"
        decoding="async"
        draggable={false}
        className="relative mx-auto mt-8 block h-auto w-full max-w-[90rem] select-none pointer-events-none sm:-mt-10 lg:-mt-16"
      />
    </section>
  );
}
