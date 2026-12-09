import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { artSrc, type ArtName } from '../art';

interface ArtProps {
  name: ArtName;
  className?: string;
  style?: CSSProperties;
  /** Above-the-fold art loads eagerly; everything else lazily. */
  eager?: boolean;
}

/** A decorative 3D illustration. It carries no meaning, so screen readers skip it. */
export function Art({ name, className, style, eager = false }: ArtProps) {
  return (
    <img
      src={artSrc(name)}
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={cn('pointer-events-none select-none', className)}
      style={style}
    />
  );
}
