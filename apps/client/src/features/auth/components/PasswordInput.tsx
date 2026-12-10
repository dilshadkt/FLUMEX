import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/cn';
import { authInputClassName } from './authStyles';

/** A password field with a button to check what was typed. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'className'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        className={cn(authInputClassName, 'pr-12')}
      />
      <button
        type="button"
        aria-label="Show password"
        aria-pressed={visible}
        onClick={() => {
          setVisible((value) => !value);
        }}
        className="absolute inset-y-0 right-1.5 my-auto grid size-9 place-items-center rounded-full text-slate-500 hover:bg-sky-wash hover:text-ink focus-visible:outline-ink"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
