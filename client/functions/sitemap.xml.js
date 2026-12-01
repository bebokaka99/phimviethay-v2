const STATIC_PATHS = [
  { path: '/', changefreq: 'hourly', priority: '1.0' },
  { path: '/dien-dan', changefreq: 'hourly', priority: '0.9' },
  { path: '/watch-party', changefreq: 'daily', priority: '0.8' },
  { path: '/gioi-thieu', changefreq: 'monthly', priority: '0.5' },
  { path: '/danh-sach/phim-moi', changefreq: 'hourly', priority: '0.9' },
  { path: '/danh-sach/phim-bo', changefreq: 'daily', priority: '0.8' },
  { path: '/danh-sach/phim-le', changefreq: 'daily', priority: '0.8' },
  { path: '/danh-sach/hoat-hinh', changefreq: 'daily', priority: '0.8' },
  { path: '/danh-sach/phim-chieu-rap', changefreq: 'daily', priority: '0.8' },
  { path: '/the-loai/hanh-dong', changefreq: 'daily', priority: '0.7' },
  { path: '/the-loai/lang-man', changefreq: 'daily', priority: '0.7' },
  { path: '/the-loai/hai', changefreq: 'daily', priority: '0.7' },
  { path: '/the-loai/chinh-kich', changefreq: 'daily', priority: '0.7' },
  { path: '/the-loai/kinh-di', changefreq: 'daily', priority: '0.7' },
  { path: '/the-loai/phieu-luu', changefreq: 'daily', priority: '0.7' },
  { path: '/quoc-gia/han-quoc', changefreq: 'daily', priority: '0.7' },
  { path: '/quoc-gia/trung-quoc', changefreq: 'daily', priority: '0.7' },
  { path: '/quoc-gia/au-my', changefreq: 'daily', priority: '0.7' },
  { path: '/quoc-gia/nhat-ban', changefreq: 'daily', priority: '0.7' },
  { path: '/quoc-gia/viet-nam', changefreq: 'daily', priority: '0.7' },
];

export async function onRequestGet({ request }) {
  const origin = new URL(request.url).origin;
  const today = new Date().toISOString().split('T')[0];

  const urlsXml = STATIC_PATHS.map(
    ({ path, changefreq, priority }) => `  <url>
    <loc>${origin}${path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
