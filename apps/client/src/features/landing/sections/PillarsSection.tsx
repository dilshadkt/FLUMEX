import { ButtonLink } from '@/components/ui/ButtonLink';
import { cn } from '@/lib/cn';
import { Art } from '../components/Art';
import { Clouds } from '../components/Clouds';
import { Hill } from '../components/Hill';
import { Backdrop, Photo } from '../components/Photo';
import { SectionHeading } from '../components/SectionHeading';
import { TornHighlight } from '../components/TornHighlight';
import { PILLARS, type PillarCard } from '../content';

function Pillar({ pillar }: { pillar: PillarCard }) {
  const [back, front] = pillar.art;
  const [backTile, frontTile] = pillar.tiles;
  return (
    <li className="flex h-[22rem] flex-col overflow-hidden rounded-2xl bg-white/90 p-5 shadow-float ring-1 ring-white backdrop-blur">
      <p className="text-sm text-slate-500">{pillar.eyebrow}</p>
      <h3 className="mt-1 font-display text-3xl text-ink">{pillar.title}</h3>
      <Photo
        slot={pillar.slot}
        className="mt-auto h-56 w-full object-contain object-bottom"
        fallback={
          <div className="relative mt-auto h-44">
            <div
              className={cn(
                'absolute bottom-0 left-0 grid aspect-[4/5] w-[52%] -rotate-6 place-items-center rounded-2xl bg-linear-to-br shadow-md',
                backTile,
              )}
            >
              <Art name={back} className="w-[78%]" />
            </div>
            <div
              className={cn(
                'absolute right-0 -bottom-4 grid aspect-[4/5] w-[52%] rotate-6 place-items-center rounded-2xl bg-linear-to-br shadow-lg',
                frontTile,
              )}
            >
              <Art name={front} className="w-[78%]" />
            </div>
          </div>
        }
      />
    </li>
  );
}

export function PillarsSection() {
  return (
    <section
      id="about"
      aria-labelledby="pillars-title"
      className="relative scroll-mt-20 overflow-hidden bg-white pt-16"
    >
      <SectionHeading
        id="pillars-title"
        eyebrow="Why does it matter?"
        title={
          <>
            <TornHighlight>Education Built for Real</TornHighlight>
            <br />
            Growth
          </>
        }
        description="Flumex helps learners build real-world skills through expert-led courses, live workshops and a clear record of everything you have booked."
        className="px-4"
      />

      <div className="relative mt-14 bg-linear-to-b from-white via-sky-wash to-sky-soft">
        <Backdrop
          slot="sky-clouds"
          fallback={<Clouds layout="band" />}
          className="[mask-image:linear-gradient(to_bottom,transparent,black_30%)]"
        />
        <ul className="relative mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {PILLARS.map((pillar) => (
            <Pillar key={pillar.title} pillar={pillar} />
          ))}
        </ul>

        <div className="relative mt-6 h-[26rem] sm:h-[30rem]">
          <Clouds layout="low" className="z-0" />
          <Photo
            slot="hill-student"
            className="absolute inset-x-0 bottom-0 h-72 w-full object-cover object-[78%_bottom] sm:h-auto"
            fallback={
              <>
                <Hill className="absolute inset-x-0 bottom-0 h-[62%]" />
                <Art
                  name="hand-up-ml"
                  className="absolute right-[4%] bottom-0 w-56 drop-shadow-[0_20px_30px_rgba(20,50,20,0.35)] sm:w-80"
                />
              </>
            }
          />
          <ButtonLink
            to="/courses"
            variant="dark"
            shape="pill"
            className="absolute top-[14%] left-1/2 -translate-x-1/2 sm:left-[60%]"
          >
            Start learning
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
