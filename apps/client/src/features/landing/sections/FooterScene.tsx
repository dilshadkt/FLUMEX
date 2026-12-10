import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { Art } from '../components/Art';
import { Clouds } from '../components/Clouds';
import { Backdrop } from '../components/Photo';
import { Birds } from '../components/Doodles';
import { slotUrl } from '../slots';
import { cn } from '@/lib/cn';

const FOOTER_LINKS = [
  { to: '/#home', label: 'Home' },
  { to: '/#courses', label: 'Courses' },
  { to: '/profile/courses', label: 'My courses' },
  { to: '/profile/payments', label: 'Payments' },
  { to: '/register', label: 'Sign up' },
] as const;

/** The closing scene: sky, a tree, learners on the grass, and the giant wordmark. */
export function FooterScene() {
  // A supplied scene sets the height through its own proportions so nobody is cropped out of it.
  const hasScene = slotUrl('footer-scene') !== undefined;
  return (
    <footer className="relative overflow-hidden">
      <div
        className={cn(
          'relative bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash',
          hasScene ? 'h-[75vw] sm:h-[min(62.5vw,60rem)]' : 'h-[34rem] pt-32 sm:h-[40rem]',
        )}
      >
        <Backdrop
          slot="footer-scene"
          className="object-center"
          fallback={
            <>
              <Clouds layout="band" />
              <Birds className="absolute top-36 left-[4%] w-[60%] text-slate-500/70" />
              <Art
                name="tree"
                className="absolute right-[-4%] bottom-16 w-[48%] max-w-[34rem] sm:right-[2%]"
              />

              {/* Grass, rising in front of the tree. */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-meadow-light to-meadow"
                style={{ borderRadius: '60% 40% 0 0 / 40px 30px 0 0' }}
              />

              <div className="absolute inset-x-0 bottom-10 mx-auto flex max-w-3xl items-end justify-center px-4">
                <div className="mr-2 mb-2 flex flex-col items-center">
                  <Art name="apple" className="w-12" />
                  <Art name="books" className="-mt-3 w-24 sm:w-28" />
                </div>
                <Art name="woman-student-ml" className="-mr-6 w-36 sm:w-48" />
                <div className="relative">
                  <Art name="man-student-md" className="w-40 sm:w-52" />
                  <Art name="laptop" className="absolute -right-8 bottom-0 w-24 sm:w-28" />
                </div>
                <Art name="woman-tech-m" className="-ml-2 w-36 sm:w-48" />
                <Art name="seedling" className="mb-1 ml-2 w-12" />
              </div>
            </>
          }
        />
      </div>

      <div className="relative bg-linear-to-t from-meadow-dark via-meadow to-[#9EC824] px-4 pb-8 text-white">
        <p
          aria-hidden="true"
          className="-mt-4 text-center font-display text-[24vw] leading-[0.85] font-bold tracking-tight sm:-mt-10 lg:text-[16rem]"
          style={{ textShadow: '6px 6px 0 var(--color-meadow-dark)' }}
        >
          Flumex
        </p>

        <nav aria-label="Footer" className="mx-auto mt-8 max-w-4xl">
          <ul className="flex flex-wrap rounded-3xl bg-white/20 p-1.5 ring-1 ring-white/30 backdrop-blur sm:rounded-full">
            {FOOTER_LINKS.map((link, index) => (
              <li
                key={link.to}
                className={`min-w-[45%] flex-1 sm:min-w-0 sm:py-1.5 ${index > 0 ? 'sm:border-l sm:border-white/30' : ''}`}
              >
                <Link
                  to={link.to}
                  className="flex items-center justify-between gap-2 rounded-full px-5 py-1.5 font-medium transition-colors hover:bg-white/20"
                >
                  {link.label}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mx-auto mt-8 flex max-w-4xl flex-col items-center justify-between gap-2 text-xs tracking-wide uppercase sm:flex-row">
          <p>© {new Date().getFullYear()} Flumex // All rights reserved</p>
          <p className="normal-case">Payments run in Razorpay test mode.</p>
        </div>
      </div>
    </footer>
  );
}
