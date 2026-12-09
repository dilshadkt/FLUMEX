import { Quote } from 'lucide-react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Art } from '../components/Art';
import { Avatar, Photo } from '../components/Photo';
import { DottedTrail, PaperPlane } from '../components/Doodles';
import { STATS, STATS_ASIDE } from '../content';

function InlineArt({ children }: { children: React.ReactNode }) {
  return (
    <span className="mx-1 inline-flex translate-y-1.5 items-center align-baseline sm:mx-2">
      {children}
    </span>
  );
}

export function StatementSection() {
  return (
    <section aria-label="What Flumex is for" className="bg-white pt-12 pb-24">
      <div className="relative mx-auto max-w-4xl px-4">
        <Quote
          className="absolute -top-10 left-2 size-10 -scale-x-100 fill-slate-300 text-slate-300 sm:left-0"
          aria-hidden="true"
        />
        <p className="text-center font-display text-[2.1rem] leading-[1.25] font-semibold tracking-tight text-ink sm:text-[3.4rem]">
          Platform that
          <InlineArt>
            <span className="flex -space-x-4">
              {(
                [
                  [4, 'man-student-md'],
                  [5, 'tech-d'],
                  [6, 'woman-tech-m'],
                ] as const
              ).map(([id, fallback]) => (
                <Avatar
                  key={id}
                  id={id}
                  fallback={fallback}
                  className="size-11 ring-3 ring-white sm:size-16"
                />
              ))}
            </span>
          </InlineArt>
          helps curious
          <InlineArt>
            <Art name="sparkles" className="size-10 sm:size-16" />
          </InlineArt>
          minds learn faster, build skills and succeed
          <InlineArt>
            <Art name="thumbs-up" className="size-10 sm:size-16" />
          </InlineArt>
          anywhere
        </p>
      </div>

      <div className="relative mx-auto mt-32 grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.6fr_0.9fr]">
        <dl className="grid gap-10">
          {STATS.map((stat) => (
            <div key={stat.label} className="grid gap-3 sm:grid-cols-[11rem_1fr] sm:gap-8">
              <div>
                <dd className="font-display text-5xl text-ink">{stat.value}</dd>
                <dt className="mt-1 text-sm text-slate-700">{stat.label}</dt>
              </div>
              <dd className="max-w-xs self-center text-slate-600">{stat.description}</dd>
            </div>
          ))}
        </dl>

        <div className="relative mx-auto mt-20 w-52 lg:mt-0">
          <DottedTrail className="absolute hidden sm:block -top-14 left-40 text-slate-400" />
          <PaperPlane className="absolute hidden sm:block -top-24 left-[17.5rem] text-brand-500" />
          <div className="aspect-[3/4] rounded-2xl bg-sky-soft" />
          <Photo
            slot="character-standing"
            className="absolute bottom-0 left-1/2 h-[calc(100%+7rem)] w-auto max-w-none -translate-x-1/2 drop-shadow-[0_16px_24px_rgba(15,40,80,0.25)]"
            fallback={
              <Art
                name="man-tech-ml"
                className="absolute -top-12 left-1/2 w-60 max-w-none -translate-x-1/2 drop-shadow-[0_16px_24px_rgba(15,40,80,0.25)]"
              />
            }
          />
        </div>

        <div className="space-y-5 text-slate-700">
          {STATS_ASIDE.map((line) => (
            <p key={line} className="max-w-xs">
              {line}
            </p>
          ))}
          <ButtonLink to="/register" variant="dark" shape="pill" className="mt-3">
            Join now
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
