import { parseVideoUrl } from '@app/shared';
import { VideoOff } from 'lucide-react';
import { cn } from '@/lib/cn';

interface VideoPlayerProps {
  url: string;
  /** Names the embedded player for screen readers. */
  title: string;
  /** Shown before a direct video file starts. */
  poster?: string | null;
  className?: string;
}

/**
 * Plays a course video in a 16:9 frame: YouTube and Vimeo links in their own embedded player
 * (YouTube's privacy-enhanced domain), a direct file in the browser's player.
 */
export function VideoPlayer({ url, title, poster, className }: VideoPlayerProps) {
  const source = parseVideoUrl(url);
  return (
    <div className={cn('relative aspect-video overflow-hidden bg-slate-950', className)}>
      {source === null ? (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-6 text-center text-sm text-slate-300">
          <VideoOff className="size-8" aria-hidden="true" />
          This video link cannot be played here.
        </div>
      ) : source.kind === 'file' ? (
        <video
          key={source.src}
          className="absolute inset-0 size-full"
          src={source.src}
          poster={poster ?? undefined}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          aria-label={title}
        >
          Your browser cannot play this video.
        </video>
      ) : (
        <iframe
          key={source.embedUrl}
          className="absolute inset-0 size-full"
          src={source.embedUrl}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}
