import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';

interface AuthCardProps {
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="mx-auto w-full max-w-md py-6 sm:py-12">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="grid size-12 place-items-center rounded-card bg-brand-600 text-white">
          <GraduationCap className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <Card className="p-6">{children}</Card>
      <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>
    </div>
  );
}
