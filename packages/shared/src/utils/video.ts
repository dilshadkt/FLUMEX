/** A recorded course's video, as the player needs it. */
export type VideoSource =
  | { kind: 'youtube'; id: string; embedUrl: string }
  | { kind: 'vimeo'; id: string; embedUrl: string }
  | { kind: 'file'; src: string };

// Parsed by hand: this package runs in the browser and on the server, with no URL global typed.
const HTTP_URL = /^https?:\/\/([^/?#@\s]+)(\/[^?#\s]*)?(\?[^#\s]*)?(#\S*)?$/i;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const YOUTUBE_ID = /^[\w-]{11}$/;
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);
const VIDEO_FILE = /\.(mp4|webm|ogg|m4v|mov)$/i;

function queryParam(query: string, name: string): string | null {
  for (const pair of query.replace(/^\?/, '').split('&')) {
    const [key, value] = pair.split('=');
    if (key === name) return value ?? '';
  }
  return null;
}

function youtubeId(host: string, path: string, query: string): string | null {
  if (host === 'youtu.be') return path.slice(1);
  if (!YOUTUBE_HOSTS.has(host)) return null;
  if (path === '/watch') return queryParam(query, 'v');
  const [, section, id] = path.split('/');
  return section === 'embed' || section === 'shorts' || section === 'live' ? (id ?? null) : null;
}

/**
 * Reads a video link an admin pasted: YouTube, Vimeo, or a direct video file over http(s).
 * Anything else is `null`, which the course schema reports as an invalid link.
 */
export function parseVideoUrl(value: string): VideoSource | null {
  const match = HTTP_URL.exec(value.trim());
  if (!match) return null;
  const host = (match[1] ?? '').toLowerCase().replace(/:\d+$/, '');
  const path = match[2] ?? '/';
  const query = match[3] ?? '';

  const youtube = youtubeId(host, path, query);
  if (youtube !== null) {
    return YOUTUBE_ID.test(youtube)
      ? {
          kind: 'youtube',
          id: youtube,
          embedUrl: `https://www.youtube-nocookie.com/embed/${youtube}`,
        }
      : null;
  }
  if (VIMEO_HOSTS.has(host)) {
    const id = path.split('/').find((part) => /^\d+$/.test(part));
    return id ? { kind: 'vimeo', id, embedUrl: `https://player.vimeo.com/video/${id}` } : null;
  }
  return VIDEO_FILE.test(path) ? { kind: 'file', src: value.trim() } : null;
}
