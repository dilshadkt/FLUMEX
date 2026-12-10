import { cn } from '@/lib/cn';
import { Art } from '../components/Art';
import { Avatar, Backdrop } from '../components/Photo';
import { Clouds } from '../components/Clouds';
import { SwoopArrow } from '../components/Doodles';
import { Scallops } from '../components/Scallops';
import { TornHighlight } from '../components/TornHighlight';
import { TESTIMONIALS, type Testimonial } from '../content';

const CARD_TILT = [
  '-rotate-[5deg] lg:translate-y-6',
  'lg:-translate-y-4',
  'rotate-[6deg] lg:translate-y-4',
];

function Letter({ testimonial, tilt }: { testimonial: Testimonial; tilt: string }) {
  return (
    <figure
      className={cn(
        'relative bg-white p-6 pb-7 shadow-[0_20px_40px_-18px_rgba(15,40,80,0.35)]',
        tilt,
      )}
    >
      <Art name="star" className="absolute -top-8 -left-6 w-16 drop-shadow-md" />
      <blockquote>
        <p className="font-display text-2xl leading-tight text-ink">{testimonial.headline}</p>
        <p className="mt-4 text-[0.95rem] leading-relaxed text-slate-600">{testimonial.quote}</p>
      </blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        <Avatar id={testimonial.avatarId} fallback={testimonial.avatar} className="size-14" />
        <span>
          <span className="block text-lg text-ink">{testimonial.name}</span>
          <span className="block text-sm text-slate-500">{testimonial.role}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export function TestimonialsSection() {
  const [first] = TESTIMONIALS;
  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-title"
      className="relative scroll-mt-20 bg-white pt-16"
    >
      <Scallops className="text-sky-soft" />
      <div className="relative overflow-hidden bg-sky-soft pb-0">
        <Backdrop
          slot="sky-clouds"
          fallback={<Clouds layout="low" className="top-1/3" />}
          className="top-1/3 h-2/3 [mask-image:linear-gradient(to_bottom,transparent,black_35%)]"
        />
        <div className="relative mx-auto max-w-4xl px-4 pt-4 text-center">
          <p className="text-slate-600">Testimonials</p>
          <h2
            id="testimonials-title"
            className="mt-5 font-display text-4xl leading-[1.15] font-semibold tracking-tight text-ink sm:text-5xl"
          >
            <TornHighlight tone="white" variant={2}>
              Flumex helped me build real skills,
            </TornHighlight>
            <br />
            not just theory.”
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-[0.95rem] text-slate-600">{first?.quote}</p>
        </div>

        <SwoopArrow className="absolute top-[24%] right-[5%] hidden text-white lg:block" />

        {/* The envelope: a white back with a peaked flap, the letters sliding out of it. */}
        <div className="relative mx-auto mt-16 max-w-6xl px-4 sm:px-6">
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-0 bottom-0 bg-white sm:inset-x-6"
            style={{ clipPath: 'polygon(0 38%, 50% 0, 100% 38%, 100% 100%, 0 100%)' }}
          />
          <ul className="relative grid gap-10 px-4 pt-28 sm:px-10 lg:grid-cols-3 lg:gap-6">
            {TESTIMONIALS.map((testimonial, index) => (
              <li key={testimonial.name}>
                <Letter testimonial={testimonial} tilt={CARD_TILT[index] ?? ''} />
              </li>
            ))}
          </ul>
          {/* Front of the envelope, folding up over the bottom of the letters. */}
          <div aria-hidden="true" className="relative -mt-16 h-56 sm:h-72">
            <div
              className="absolute inset-0 bg-linear-to-b from-slate-100 to-white"
              style={{ clipPath: 'polygon(0 0, 50% 100%, 100% 0, 100% 100%, 0 100%)' }}
            />
            <div
              className="absolute inset-0 bg-white"
              style={{ clipPath: 'polygon(0 30%, 42% 100%, 0 100%)' }}
            />
            <div
              className="absolute inset-0 bg-white"
              style={{ clipPath: 'polygon(100% 30%, 58% 100%, 100% 100%)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
