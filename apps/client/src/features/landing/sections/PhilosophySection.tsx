import { ButtonLink } from '@/components/ui/ButtonLink';
import { Art } from '../components/Art';
import { Photo } from '../components/Photo';
import { SectionHeading } from '../components/SectionHeading';
import { TornHighlight } from '../components/TornHighlight';
import { PHILOSOPHY } from '../content';

export function PhilosophySection() {
  return (
    <section
      aria-labelledby="philosophy-title"
      className="relative z-10 bg-linear-to-b from-white via-sky-wash to-transparent pt-20"
    >
      <SectionHeading
        id="philosophy-title"
        eyebrow="Our philosophy"
        title={
          <>
            <TornHighlight>More Than Courses</TornHighlight>
            <br />A Smarter Way to Learn.
          </>
        }
        description="Practical, industry-ready courses taught by expert instructors. Learn at your own pace or live, from anywhere."
        className="px-4"
      />
      <ul className="relative mx-auto mt-14 -mb-24 grid max-w-3xl gap-5 px-4 sm:grid-cols-2">
        {PHILOSOPHY.map((item, index) => (
          <li
            key={item.title}
            className="flex flex-col items-center rounded-[1.75rem] bg-white px-8 pt-10 pb-8 text-center shadow-float"
          >
            <Photo
              slot={item.slot}
              className="h-44 w-auto animate-float motion-reduce:animate-none"
              style={{ animationDelay: `${index * -3}s` }}
              fallback={
                <Art
                  name={item.art}
                  className="size-40 animate-float motion-reduce:animate-none"
                  style={{ animationDelay: `${index * -3}s` }}
                />
              }
            />
            <h3 className="mt-8 font-display text-2xl text-ink">{item.title}</h3>
            <p className="mt-3 max-w-64 text-sm text-slate-500">{item.description}</p>
            <ButtonLink
              to={index === 0 ? '/#courses' : '/register'}
              variant="dark"
              shape="pill"
              className="mt-7"
            >
              {item.cta}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
