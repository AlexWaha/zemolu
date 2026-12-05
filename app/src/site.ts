// Site metadata read from the page HTML: title, og:image and icons.
// Used by the page and by the service worker, so no DOMParser: a regex over <meta>/<link> tags.

const TAG = /<(meta|link)\b[^>]*>/gi;
const ATTR = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(1).replace(/^x/i, ''), /^#x/i.test(e) ? 16 : 10)) : (ENTITIES[e.toLowerCase()] ?? m));

// Under `npm run dev` the page is an ordinary localhost site without the extension's host permissions,
// so cross-origin requests go through the dev server (see vite.config.ts). Dropped from builds.
const viaDevProxy = import.meta.env.DEV && typeof location !== 'undefined' && location.protocol.startsWith('http');

/** fetch() that also reports the final URL after redirects. */
async function get(url: string, timeout: number): Promise<{ res: Response; finalUrl: string }> {
  const signal = AbortSignal.timeout(timeout);
  if (!viaDevProxy) {
    const res = await fetch(url, { signal });
    return { res, finalUrl: res.url || url };
  }
  const res = await fetch('/__proxy?url=' + encodeURIComponent(url), { signal });
  return { res, finalUrl: res.headers.get('x-final-url') || url };
}

export type SiteMeta = { title: string; image?: string; icons: { url: string; size: number }[] };

export async function fetchSiteMeta(pageUrl: string): Promise<SiteMeta | null> {
  let res: Response, finalUrl: string;
  try {
    ({ res, finalUrl } = await get(pageUrl, 6000));
  } catch {
    return null;
  }
  if (!res.ok || !(res.headers.get('content-type') || '').includes('html')) return null;
  const html = (await res.text()).slice(0, 400_000);
  const head = html.slice(0, Math.max(html.search(/<\/head>/i), 0) || html.length);
  const base = finalUrl;
  const abs = (href: string) => {
    try {
      return new URL(decode(href.trim()), base).href;
    } catch {
      return undefined;
    }
  };

  const meta: SiteMeta = { title: decode(/<title[^>]*>([^<]*)/i.exec(head)?.[1] || '').trim(), icons: [] };
  for (const [tag, name] of head.matchAll(TAG)) {
    const a: Record<string, string> = {};
    for (const [, key, v1, v2, v3] of tag.matchAll(ATTR)) a[key.toLowerCase()] = v1 ?? v2 ?? v3;
    if (name.toLowerCase() === 'meta') {
      const key = (a.property || a.name || '').toLowerCase();
      if (!meta.image && a.content && ['og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image'].includes(key)) {
        meta.image = abs(a.content);
      }
    } else if (/\bicon\b/i.test(a.rel || '') && a.href) {
      const url = abs(a.href);
      const sizes = (a.sizes || '').toLowerCase();
      const size = sizes === 'any' ? 512 : Math.max(0, ...sizes.split(/\s+/).map((s) => parseInt(s) || 0));
      if (url) meta.icons.push({ url, size: size || (/apple-touch/i.test(a.rel) ? 180 : 32) });
    }
  }
  meta.icons.sort((x, y) => y.size - x.size);
  meta.icons.push({ url: new URL('/favicon.ico', base).href, size: 0 });
  return meta;
}

export function toBase64(buf: ArrayBuffer): string {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export const blobToDataUrl = async (blob: Blob) => `data:${blob.type};base64,${toBase64(await blob.arrayBuffer())}`;

/** Draw an image no wider than maxWidth and encode it. */
/**
 * Width of stored tile pictures (screenshots, share images, uploads). The capture window is 1280 px wide;
 * a tile is at most ~600 CSS px, so this stays sharp on 2x screens.
 */
export const PREVIEW_WIDTH = 1280;

export async function resizeImage(blob: Blob, maxWidth: number, type: 'image/jpeg' | 'image/png'): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const w = Math.min(maxWidth, bmp.width);
  const h = Math.round((bmp.height * w) / bmp.width);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  // the default (low) smoothing turns small text into noise when shrinking a screenshot
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  return blobToDataUrl(await canvas.convertToBlob({ type, quality: 0.9 }));
}

/** Download an image and return it as a data URL, resized; SVG and other undecodable images are kept as they are. */
export async function imageDataUrl(src: string, maxWidth: number, type: 'image/jpeg' | 'image/png'): Promise<string | null> {
  try {
    const { res } = await get(src, 8000);
    const blob = await res.blob();
    if (!res.ok || !blob.type.startsWith('image/') || !blob.size) return null;
    return await resizeImage(blob, maxWidth, type).catch(() => (blob.size < 200_000 ? blobToDataUrl(blob) : null));
  } catch {
    return null;
  }
}

/** The site's own icon, largest declared first, /favicon.ico last. */
export async function fetchIcon(pageUrl: string): Promise<string | null> {
  const meta = await fetchSiteMeta(pageUrl);
  const candidates = meta?.icons ?? [{ url: new URL('/favicon.ico', pageUrl).href, size: 0 }];
  for (const c of candidates) {
    const data = await imageDataUrl(c.url, 128, 'image/png');
    if (data) return data;
  }
  return null;
}

/** The page's og:image (or twitter:image) as a preview. */
export async function fetchOgImage(pageUrl: string): Promise<string | null> {
  const image = (await fetchSiteMeta(pageUrl))?.image;
  return image ? imageDataUrl(image, PREVIEW_WIDTH, 'image/jpeg') : null;
}
