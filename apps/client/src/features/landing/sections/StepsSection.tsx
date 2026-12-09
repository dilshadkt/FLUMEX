import { ButtonLink } from '@/components/ui/ButtonLink';
import { cn } from '@/lib/cn';
import { Art } from '../components/Art';
import { Photo } from '../components/Photo';
import { CurlyArrow } from '../components/Doodles';
import { SectionHeading } from '../components/SectionHeading';
import { TornHighlight } from '../components/TornHighlight';
import { STEPS } from '../content';

export function StepsSection() {
  return (
    <section aria-labelledby="steps-title" className="overflow-hidden bg-white pt-24 pb-12">
      <SectionHeading
        id="steps-title"
        eyebrow="How learning works at Flumex"
        title={
          <>
            Learning <br />
            <TornHighlight variant={2}>Built Around Real Life</TornHighlight>
          </>
        }
        description="Practical, industry-ready courses taught by expert instructors. Learn at your own pace or live, from anywhere."
        className="px-4"
      />

      <ol className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        {STEPS.map((step, index) => {
          const flipped = index % 2 === 1;
          return (
            <li key={step.title} className="relative grid items-center gap-8 py-14 md:grid-cols-2">
              <CurlyArrow
                className={cn(
                  'absolute -top-4 left-[34%] hidden w-40 text-ink md:block',
                  !flipped && '-scale-x-100',
                )}
              />
              <div
                className={cn(
                  'max-w-md',
                  flipped ? 'md:order-2 md:justify-self-start' : 'md:pl-10',
                )}
              >
                <h3 className="font-display text-4xl leading-tight text-ink sm:text-[2.6rem]">
                  {step.title}
                </h3>
                <p className="mt-4 text-lg leading-relaxed text-slate-600">{step.description}</p>
                <ButtonLink to="/courses" variant="dark" shape="pill" className="mt-7">
                  {step.cta}
                </ButtonLink>
              </div>
              <div className={cn('relative grid place-items-center', flipped && 'md:order-1')}>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute size-72 rounded-full blur-3xl',
                    flipped ? 'bg-sky-soft' : 'bg-amber-100',
                  )}
                />
                <Photo
                  slot={flipped ? 'bolt-blue' : 'bolt-orange'}
                  className="relative w-72 drop-shadow-[0_30px_40px_rgba(15,40,80,0.25)] sm:w-96"
                  fallback={
                    <Art
                      name="bolt"
                      className={cn(
                        'relative w-64 drop-shadow-[0_30px_40px_rgba(15,40,80,0.25)] sm:w-80',
                        flipped ? '-rotate-12 hue-rotate-[175deg] saturate-150' : 'rotate-12',
                      )}
                    />
                  }
                />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
