import { CalendarCheck, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Photo } from '@/features/landing/components/Photo';

const PERKS: { icon: LucideIcon; text: string }[] = [
  { icon: Users, text: 'Recorded courses and live workshops' },
  { icon: CalendarCheck, text: 'Your seat is held while you pay' },
  { icon: ShieldCheck, text: 'Secure payments through Razorpay' },
];

interface AuthCardProps {
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}

/** The form, with an illustrated panel beside it on wide screens. */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="grid w-full max-w-md rounded-[2rem] bg-white p-2.5 shadow-float lg:max-w-5xl lg:grid-cols-2">
      {/* React 19 hoists <title> into <head>. */}
      <title>{`${title} · Flumex`}</title>
      <div className="hidden min-h-[36rem] flex-col overflow-hidden rounded-[1.5rem] bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash lg:flex">
        <div className="p-9">
          <p className="font-display text-4xl leading-tight font-semibold tracking-tight text-ink">
            Learn smarter.
            <br />
            Grow faster.
          </p>
          <ul className="mt-6 space-y-3">
            {PERKS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-[0.95rem] text-slate-700">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/80 text-ink">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        {/* The art is very wide, so it is cropped around the student. */}
        <Photo
          slot="hill-student"
          eager
          fallback={null}
          className="mt-auto h-60 w-full object-cover object-[80%_bottom]"
        />
      </div>

      <div className="flex min-w-0 flex-col justify-center px-4 py-8 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-slate-600">{description}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>
        </div>
      </div>
    </div>
  );
}
