import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { slotUrl, type AvatarId, type SlotName } from '../slots';
import { Art } from './Art';
import type { ArtName } from '../art';

interface PhotoProps {
  slot: SlotName;
  /** Shown when no image has been supplied for the slot. */
  fallback: ReactNode;
  className?: string;
  style?: CSSProperties;
  eager?: boolean;
}

/** A decorative image from a slot, or its fallback. Decorative, so hidden from screen readers. */
export function Photo({ slot, fallback, className, style, eager = false }: PhotoProps) {
  const url = slotUrl(slot);
  if (!url) return fallback;
  return (
    <img
      src={url}
      alt=""
      aria-hidden="true"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={cn('pointer-events-none select-none', className)}
      style={style}
    />
  );
}

/** A full-bleed background image that fills its (relatively positioned) parent. */
export function Backdrop({
  slot,
  fallback,
  className,
  eager,
}: {
  slot: SlotName;
  fallback?: ReactNode;
  className?: string;
  eager?: boolean;
}) {
  return (
    <Photo
      slot={slot}
      fallback={fallback}
      eager={eager}
      className={cn('absolute inset-0 size-full object-cover', className)}
    />
  );
}

interface AvatarProps {
  id: AvatarId;
  fallback: ArtName;
  /** Size classes for the circle, e.g. "size-10". */
  className: string;
  eager?: boolean;
}

/** A round portrait: the supplied avatar for `id`, or an emoji-style person. */
export function Avatar({ id, fallback, className, eager = false }: AvatarProps) {
  const url = slotUrl(`avatar-${id}`);
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-sky-soft',
        className,
      )}
    >
      {url ? (
        <img
          src={url}
          alt=""
          aria-hidden="true"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="size-full object-cover"
        />
      ) : (
        <Art name={fallback} eager={eager} className="size-[85%] translate-y-[8%]" />
      )}
    </span>
  );
}
