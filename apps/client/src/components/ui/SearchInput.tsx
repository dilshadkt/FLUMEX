import { Search } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from '@/lib/hooks/useDebouncedCallback';
import { cn } from '@/lib/cn';
import { Input } from './Input';

const SEARCH_DEBOUNCE_MS = 350;

interface SearchInputProps {
  /** The committed value (usually from the URL). */
  value: string;
  onDebouncedChange: (value: string) => void;
  /** Accessible name when there is no visible <label> (inside a FormField, leave it out). */
  label?: string;
  id?: string;
  'aria-describedby'?: string;
  placeholder?: string;
  className?: string;
  type?: 'search' | 'email';
}

/** A text filter that only commits after typing pauses, so each keystroke is not a request. */
export function SearchInput({
  value,
  onDebouncedChange,
  label,
  placeholder,
  className,
  type = 'search',
  id,
  'aria-describedby': describedBy,
}: SearchInputProps) {
  const [text, setText] = useState(value);
  const [committed, setCommitted] = useState(value);
  const commit = useDebouncedCallback((next: string) => {
    onDebouncedChange(next.trim());
  }, SEARCH_DEBOUNCE_MS);

  // The committed value changed from outside (e.g. "Clear filters"): show it.
  if (committed !== value) {
    setCommitted(value);
    setText(value);
  }

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <Input
        id={id}
        type={type}
        aria-label={label}
        aria-describedby={describedBy}
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          commit(event.target.value);
        }}
        className="pl-9"
      />
    </div>
  );
}
