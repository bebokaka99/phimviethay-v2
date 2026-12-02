const ALLOWED_HOSTS = ['vsmov.com', 'streamvsmov.com'];

function isAllowedSegmentUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return null;
    }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
        return null;
    }
    const host = parsed.hostname.toLowerCase();
    const hostOk = ALLOWED_HOSTS.some((base) => host === base || host.endsWith(`.${base}`));
    if (!hostOk) return null;

    const pathLower = parsed.pathname.toLowerCase();
    const looksLikeMedia =
        /\.(png|ts|m4s|mp4|aac|webm|vtt|key)$/i.test(pathLower) ||
        pathLower.startsWith('/file/') ||
        pathLower.startsWith('/stream/');
    if (!looksLikeMedia || pathLower.endsWith('.html')) return null;

    return parsed;
}

export async function onRequest({ request }) {
    if (request.method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: {
                'access-control-allow-origin': '*',
                'access-control-allow-methods': 'GET, HEAD, OPTIONS',
                'access-control-max-age': '86400',
            },
        });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method Not Allowed', { status: 405 });
    }

    const reqUrl = new URL(request.url);
    const target = isAllowedSegmentUrl(reqUrl.searchParams.get('url'));
    if (!target) {
        return new Response('Invalid target URL', {
            status: 400,
            headers: { 'cache-control': 'no-store' },
        });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);

    try {
        const forwardHeaders = new Headers({ Accept: '*/*' });
        const range = request.headers.get('range');
        if (range) forwardHeaders.set('Range', range);

        // Server-side fetch không gửi header Origin -> dùng chung CF HIT cache trên edge thay vì phân mảnh theo Vary: origin
        const upstream = await fetch(target.toString(), {
            method: request.method,
            headers: forwardHeaders,
            signal: controller.signal,
            cf: {
                cacheEverything: true,
                cacheTtl: 86400,
            },
        });

        if (!upstream.ok && upstream.status !== 206) {
            return new Response(`Upstream error ${upstream.status}`, {
                status: upstream.status >= 500 ? 502 : upstream.status,
                headers: {
                    'access-control-allow-origin': '*',
                    'cache-control': 'no-store',
                },
            });
        }

        const headers = new Headers();
        headers.set('content-type', upstream.headers.get('content-type') || 'application/octet-stream');
        const contentLen = upstream.headers.get('content-length');
        if (contentLen) headers.set('content-length', contentLen);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) headers.set('content-range', contentRange);
        const acceptRanges = upstream.headers.get('accept-ranges');
        if (acceptRanges) headers.set('accept-ranges', acceptRanges);
        const etag = upstream.headers.get('etag');
        if (etag) headers.set('etag', etag);

        headers.set('cache-control', 'public, max-age=31536000, immutable');
        headers.set('access-control-allow-origin', '*');
        headers.set('x-content-type-options', 'nosniff');

        return new Response(request.method === 'HEAD' ? null : upstream.body, {
            status: upstream.status,
            headers,
        });
    } catch {
        return new Response('Upstream fetch failed', {
            status: 502,
            headers: {
                'access-control-allow-origin': '*',
                'cache-control': 'no-store',
            },
        });
    } finally {
        clearTimeout(timer);
    }
}
