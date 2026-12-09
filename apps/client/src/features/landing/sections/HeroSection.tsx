import { ButtonLink } from '@/components/ui/ButtonLink';
import { useCourses } from '@/features/courses/hooks';
import { pluralize } from '@/lib/format';
import { Art } from '../components/Art';
import { Clouds } from '../components/Clouds';
import { HERO } from '../content';
import type { ArtName } from '../art';

/** The crowd of learners rising from the bottom of the hero, back row first. */
const CROWD: { name: ArtName; className: string }[] = [
  { name: 'man-tech-ml', className: 'left-[2%] bottom-[18%] w-[26%] -rotate-6' },
  { name: 'woman-raise-m', className: 'left-[22%] bottom-[30%] w-[20%] rotate-3' },
  { name: 'tech-d', className: 'left-[40%] bottom-[34%] w-[17%] -rotate-2' },
  { name: 'man-raise-md', className: 'left-[56%] bottom-[30%] w-[20%] rotate-6' },
  { name: 'woman-artist-ml', className: 'right-[1%] bottom-[16%] w-[27%] rotate-6' },
  { name: 'man-student-md', className: 'left-[12%] -bottom-[6%] w-[30%] -rotate-3' },
  { name: 'hand-up-ml', className: 'right-[12%] -bottom-[6%] w-[30%] rotate-3' },
  { name: 'woman-student-ml', className: 'left-[33%] -bottom-[14%] w-[34%]' },
];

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
      <div className="relative mx-auto max-w-4xl px-4 text-center">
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

      <div className="relative mx-auto mt-10 aspect-[1.5/1] max-w-6xl sm:mt-4 sm:aspect-[2.1/1]">
        {CROWD.map((person, index) => (
          <Art
            key={person.name}
            name={person.name}
            eager
            className={`absolute h-auto drop-shadow-[0_18px_30px_rgba(15,40,80,0.25)] ${person.className}`}
            style={{ zIndex: index }}
          />
        ))}
      </div>
    </section>
  );
}
