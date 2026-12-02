const CRAWLER_UA_RE = /facebookexternalhit|facebot|zalo|telegrambot|twitterbot|discordbot|slackbot|whatsapp|linkedinbot|pinterest|googlebot|bingbot|yandex|duckduckbot|applebot|skypeuripreview|vkshare|embedly|petalbot|bytespider/i;

export function isCrawlerRequest(request) {
  const url = new URL(request.url);
  if (url.searchParams.get('__og_preview') === '1') return true;
  const ua = request.headers.get('user-agent') || '';
  return CRAWLER_UA_RE.test(ua);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(html = '') {
  return String(html).replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchJsonWithTimeout(url, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMovieForSeo(slug) {
  if (!slug) return null;
  const cleanSlug = String(slug).replace(/^player-/, '').trim();
  if (!cleanSlug) return null;

  const encoded = encodeURIComponent(cleanSlug);

  // 1. Nguồn chính: Vsmov
  const vsmov = await fetchJsonWithTimeout(`https://vsmov.com/api/phim/${encoded}`);
  if (vsmov?.movie?.name) {
    const m = vsmov.movie;
    return {
      slug: m.slug || cleanSlug,
      name: m.name,
      originName: m.origin_name || '',
      year: m.year || '',
      quality: m.quality || 'HD',
      lang: m.lang || 'Vietsub',
      episodeCurrent: m.episode_current || '',
      description: stripHtml(m.content || ''),
      posterUrl: m.poster_url || '',
      thumbUrl: m.thumb_url || '',
    };
  }

  // 2. Nguồn dự phòng: Nguồn C
  const nguonc = await fetchJsonWithTimeout(`https://phim.nguonc.com/api/film/${encoded}`);
  if (nguonc?.movie?.name) {
    const m = nguonc.movie;
    return {
      slug: m.slug || cleanSlug,
      name: m.name,
      originName: m.original_name || '',
      year: '',
      quality: m.quality || 'HD',
      lang: m.language || 'Vietsub',
      episodeCurrent: m.current_episode || '',
      description: stripHtml(m.description || ''),
      posterUrl: m.poster_url || '',
      thumbUrl: m.thumb_url || '',
    };
  }

  return null;
}

export function injectMovieMeta(html, request, movie, mode = 'detail') {
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;
  const canonicalUrl = `${origin}${reqUrl.pathname}`;
  const fallbackImage = `${origin}/og-cover.png`;

  const yearPart = movie.year ? ` (${movie.year})` : '';
  const epPart = movie.episodeCurrent ? ` - ${movie.episodeCurrent}` : '';
  const title =
    mode === 'watch'
      ? `Đang phát ${movie.name}${yearPart}${epPart} | PhimVietHay`
      : `Xem phim ${movie.name}${yearPart} - ${movie.quality} ${movie.lang} | PhimVietHay`;

  const rawDesc =
    movie.description ||
    `Xem phim ${movie.name}${movie.originName ? ` (${movie.originName})` : ''} chất lượng ${movie.quality} ${movie.lang} miễn phí tại PhimVietHay.`;
  const description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157)}...` : rawDesc;

  const candidateImg = [movie.posterUrl, movie.thumbUrl].find(
    (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())
  );
  // Proxy ảnh qua cùng origin (/og-poster) để bot Facebook đọc có Content-Length ổn định, tránh bị hotlink/block từ nguồn ngoài
  const image = candidateImg
    ? `${origin}/og-poster?slug=${encodeURIComponent(movie.slug)}&src=${encodeURIComponent(candidateImg.trim())}`
    : fallbackImage;

  // Xóa meta mặc định trong index.html để tránh trùng thẻ og:*/twitter:*/description
  const cleanedHtml = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, '')
    .replace(/<meta\s+property=["']og:(?:title|description|image|image:secure_url|image:type|image:width|image:height|image:alt|url|type)["'][^>]*>\s*/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, '');

  const movieJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Movie',
    name: movie.name,
    alternateName: movie.originName || undefined,
    description,
    image,
    url: canonicalUrl,
  }).replace(/</g, '\\u003c');

  const metaBlock = `
    <title>${escapeHtml(title)}</title>
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(image)}" />
    <meta property="og:image:alt" content="${escapeHtml(movie.name)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <script type="application/ld+json">${movieJsonLd}</script>
  </head>`;

  return cleanedHtml.replace(/<\/head>/i, metaBlock);
}

async function fetchSpaAsset(env, request) {
  let assetRes = await env.ASSETS.fetch(request);
  const ct = assetRes.headers.get('content-type') || '';
  if (!assetRes.ok || !ct.includes('text/html')) {
    assetRes = await env.ASSETS.fetch(new URL('/', request.url));
  }
  return assetRes;
}

export async function handleMovieSeo(context, mode = 'detail') {
  const { request, params, env } = context;

  const assetRes = await fetchSpaAsset(env, request);

  // Người dùng thật: trả SPA Shell ngay lập tức (0ms trễ)
  if (!isCrawlerRequest(request)) {
    return assetRes;
  }

  const html = await assetRes.text();
  try {
    const movie = await fetchMovieForSeo(params?.slug);
    if (!movie) {
      return new Response(html, { status: 200, headers: assetRes.headers });
    }
    const modifiedHtml = injectMovieMeta(html, request, movie, mode);
    const headers = new Headers(assetRes.headers);
    headers.set('content-type', 'text/html; charset=utf-8');
    return new Response(modifiedHtml, { status: 200, headers });
  } catch (err) {
    console.error('SEO Injection Error:', err);
    return new Response(html, { status: 200, headers: assetRes.headers });
  }
}
