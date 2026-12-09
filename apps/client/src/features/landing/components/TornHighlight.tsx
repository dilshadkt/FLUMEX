import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Builds a clip-path with ragged top and bottom edges, like a strip of torn paper. */
function tornPaperClipPath(seed: number, teeth = 34): string {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const top: string[] = [];
  const bottom: string[] = [];
  for (let index = 0; index <= teeth; index += 1) {
    const x = ((index / teeth) * 100).toFixed(2);
    top.push(`${x}% ${(random() * 9).toFixed(2)}%`);
    bottom.unshift(`${x}% ${(91 + random() * 9).toFixed(2)}%`);
  }
  return `polygon(${[...top, ...bottom].join(', ')})`;
}

const CLIP_PATHS = [tornPaperClipPath(7), tornPaperClipPath(23), tornPaperClipPath(91)];

interface TornHighlightProps {
  children: ReactNode;
  tone?: 'sky' | 'white';
  /** Picks one of a few torn shapes so neighbouring headings do not look identical. */
  variant?: 0 | 1 | 2;
}

/** The design's signature heading highlight: a torn strip of coloured paper behind the words. */
export function TornHighlight({ children, tone = 'sky', variant = 0 }: TornHighlightProps) {
  return (
    <span className="relative inline-block px-3 sm:px-4 sm:whitespace-nowrap">
      <span
        aria-hidden="true"
        className={cn('absolute -inset-y-1 inset-x-0', tone === 'sky' ? 'bg-sky-soft' : 'bg-white')}
        style={{ clipPath: CLIP_PATHS[variant] }}
      />
      <span className="relative">{children}</span>
    </span>
  );
}
