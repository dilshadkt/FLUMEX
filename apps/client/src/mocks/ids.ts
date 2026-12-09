const HEX = '0123456789abcdef';
const ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function randomFrom(alphabet: string, length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

/** A 24-hex id shaped like a MongoDB ObjectId, so the shared `objectIdSchema` accepts it. */
export function objectId(): string {
  const timestamp = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, '0');
  return timestamp + randomFrom(HEX, 16);
}

export function randomToken(length = 43): string {
  return randomFrom(ALPHANUMERIC, length);
}

export function razorpayStyleId(prefix: 'order' | 'pay' | 'rfnd', marker = ''): string {
  return `${prefix}_${marker}${randomFrom(ALPHANUMERIC, 14)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
