import { fetchMovieForSeo } from '../shared/seoMeta.js';

const ALLOWED_IMAGE_HOSTS = [
  'vsmov.com',
  'phim.nguonc.com',
  'nguonc.com',
  'image.tmdb.org',
  'phimimg.com',
  'img.ophim.live',
];

function isAllowedImageUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_IMAGE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

async function fetchImageBytes(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'image/jpeg,image/png,image/webp,image/*,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; PhimVietHay-OG/1.0)',
      },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/')) return null;
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 100 || buf.byteLength > 6 * 1024 * 1024) return null;
    return { buf, contentType: ct.split(';')[0] };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fallbackCover(env, request) {
  const coverUrl = new URL('/og-cover.png', request.url);
  const res = await env.ASSETS.fetch(new Request(coverUrl));
  const buf = await res.arrayBuffer();
  return new Response(buf, {
    status: 200,
    headers: {
      'content-type': 'image/png',
      'content-length': String(buf.byteLength),
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function onRequestGet({ request, env }) {
  const reqUrl = new URL(request.url);
  const slug = reqUrl.searchParams.get('slug') || '';
  const srcParam = reqUrl.searchParams.get('src') || '';

  let targetUrl = isAllowedImageUrl(srcParam) ? srcParam : '';

  if (!targetUrl && slug) {
    const movie = await fetchMovieForSeo(slug);
    const candidate = [movie?.posterUrl, movie?.thumbUrl].find((u) => u && isAllowedImageUrl(u));
    if (candidate) targetUrl = candidate;
  }

  if (targetUrl) {
    const img = await fetchImageBytes(targetUrl);
    if (img) {
      return new Response(img.buf, {
        status: 200,
        headers: {
          'content-type': img.contentType,
          'content-length': String(img.buf.byteLength),
          'cache-control': 'public, max-age=86400',
          'x-content-type-options': 'nosniff',
        },
      });
    }
  }

  return fallbackCover(env, request);
}
