import axios from 'axios';

// --- CẤU HÌNH API VSMOV (Nguồn chính) & NGUỒN C (Nguồn phụ/dự phòng) ---
// Vsmov Docs: https://vsmov.com/api-document — public, không cần token.
// Nguồn C Docs: https://phim.nguonc.com/api/ — public CORS (*), không cần token.
const client = axios.create({
    baseURL: 'https://vsmov.com/api',
    headers: { 'Content-Type': 'application/json' },
    timeout: 8000
});

const nguoncClient = axios.create({
    baseURL: 'https://phim.nguonc.com/api',
    headers: { 'Content-Type': 'application/json' },
    timeout: 8000
});

export const IMG_URL = '';
export let DYNAMIC_CDN = '';

// --- HELPER FUNCTIONS ---
const PLACEHOLDER = 'https://placehold.co/300x450?text=No+Image';

// --- EPISODE CACHE & QUEUE FETCHER ---
const EP_CACHE_KEY = 'pvh_episode_cache_v2';
const EP_CACHE_TTL_MS = 30 * 60 * 1000; // 30 phút
const MAX_EP_CACHE_ENTRIES = 500;
const episodeCache = new Map();

try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(EP_CACHE_KEY) : null;
    if (raw) {
        const parsed = JSON.parse(raw);
        const now = Date.now();
        Object.entries(parsed).forEach(([k, v]) => {
            if (v && typeof v === 'object' && v.ep && (now - Number(v.ts || 0) < EP_CACHE_TTL_MS)) {
                episodeCache.set(k, v);
            }
        });
    }
} catch { /* Bỏ qua nếu storage không hỗ trợ */ }

let persistEpTimer = null;
const persistEpCache = () => {
    if (persistEpTimer) return;
    persistEpTimer = setTimeout(() => {
        persistEpTimer = null;
        try {
            if (typeof localStorage === 'undefined') return;
            while (episodeCache.size > MAX_EP_CACHE_ENTRIES) {
                const oldestKey = episodeCache.keys().next().value;
                episodeCache.delete(oldestKey);
            }
            const obj = Object.fromEntries(episodeCache);
            localStorage.setItem(EP_CACHE_KEY, JSON.stringify(obj));
        } catch { /* Bỏ qua nếu storage đầy */ }
    }, 300);
};

export const getCachedEpisode = (slug) => {
    if (!slug) return null;
    const cleanSlug = slug.replace(/^player-/, '');
    const entry = episodeCache.get(cleanSlug);
    if (!entry) return null;
    if (Date.now() - Number(entry.ts || 0) >= EP_CACHE_TTL_MS) {
        episodeCache.delete(cleanSlug);
        return null;
    }
    return entry.ep || null;
};

// Dùng chung 1 IntersectionObserver cho tất cả MovieCard để chỉ fetch tập khi sắp vào khung nhìn
const cardVisibilityCallbacks = new WeakMap();
let sharedCardObserver = null;

export const observeCardVisibility = (el, onVisible) => {
    if (!el || typeof IntersectionObserver === 'undefined') {
        onVisible();
        return () => {};
    }
    if (!sharedCardObserver) {
        sharedCardObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const cb = cardVisibilityCallbacks.get(entry.target);
                    if (cb) {
                        cardVisibilityCallbacks.delete(entry.target);
                        sharedCardObserver?.unobserve(entry.target);
                        cb();
                    }
                });
            },
            { rootMargin: '250px' }
        );
    }
    cardVisibilityCallbacks.set(el, onVisible);
    sharedCardObserver.observe(el);
    return () => {
        cardVisibilityCallbacks.delete(el);
        sharedCardObserver?.unobserve(el);
    };
};

const notifyEpListeners = (slug, ep) => {
    const cbs = epListeners.get(slug);
    if (cbs) {
        cbs.forEach(cb => {
            try { cb(ep); } catch { /* Bỏ qua callback lỗi */ }
        });
        epListeners.delete(slug);
    }
};

const queue = [];
let activeQueueRequests = 0;
const MAX_CONCURRENT_EP_REQUESTS = 4;
const epListeners = new Map();

const processEpQueue = () => {
    while (activeQueueRequests < MAX_CONCURRENT_EP_REQUESTS && queue.length > 0) {
        const slug = queue.shift();
        activeQueueRequests++;

        // Ưu tiên hỏi Vsmov, nếu lỗi/404 thì hỏi Nguồn C
        client.get(`/phim/${slug}`)
            .then((response) => {
                const resData = response.data;
                const ep = resData?.movie?.episode_current || 'Full';
                episodeCache.set(slug, { ep, ts: Date.now() });
                persistEpCache();
                notifyEpListeners(slug, ep);
            })
            .catch(() => {
                nguoncClient.get(`/film/${slug}`)
                    .then((resN) => {
                        const ep = resN.data?.movie?.current_episode || 'Full';
                        episodeCache.set(slug, { ep, ts: Date.now() });
                        persistEpCache();
                        notifyEpListeners(slug, ep);
                    })
                    .catch(() => {
                        episodeCache.set(slug, { ep: 'Full', ts: Date.now() });
                        persistEpCache();
                    });
            })
            .finally(() => {
                activeQueueRequests--;
                processEpQueue();
            });
    }
};

export const fetchEpisodeCurrent = (slug, onLoaded) => {
    if (!slug) return () => {};
    const cleanSlug = slug.replace(/^player-/, '');

    const cached = getCachedEpisode(cleanSlug);
    if (cached) {
        onLoaded(cached);
        return () => {};
    }

    if (!epListeners.has(cleanSlug)) {
        epListeners.set(cleanSlug, new Set());
    }
    epListeners.get(cleanSlug).add(onLoaded);

    if (!queue.includes(cleanSlug)) {
        queue.push(cleanSlug);
        processEpQueue();
    }

    return () => {
        epListeners.get(cleanSlug)?.delete(onLoaded);
    };
};

const resolveImg = (url) => {
    if (!url || typeof url !== 'string' || url === '') return PLACEHOLDER;
    if (url.startsWith('http')) return url;
    return url;
};

export const cleanStr = (s = '') => {
    return s
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .replace(/[^a-z0-9]/g, '');
};

export const slugifyText = (text = '') => {
    return text
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
};

const extractNguonCGroups = (categoryObj) => {
    let categories = [];
    let countries = [];
    if (!categoryObj) return { categories, countries };

    const items = Array.isArray(categoryObj) ? categoryObj : Object.values(categoryObj);
    for (const group of items) {
        const groupName = group?.group?.name;
        const list = group?.list || [];
        if (groupName === 'Thể loại') {
            categories = list.map(c => ({ id: c.id, name: c.name, slug: slugifyText(c.name) }));
        } else if (groupName === 'Quốc gia') {
            countries = list.map(c => ({ id: c.id, name: c.name, slug: slugifyText(c.name) }));
        }
    }
    return { categories, countries };
};

export const sortEpisodesNaturally = (epList = []) => {
    return [...epList].sort((a, b) => {
        const strA = String(a?.name ?? '').trim();
        const strB = String(b?.name ?? '').trim();
        const numA = parseInt(strA.match(/\d+/)?.[0] || '0', 10);
        const numB = parseInt(strB.match(/\d+/)?.[0] || '0', 10);
        if (numA && numB && numA !== numB) return numA - numB;
        return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
    });
};

export const sanitizeMovie = (m = {}) => ({
    ...m,
    poster_url: typeof m.poster_url === 'string' && m.poster_url
        ? resolveImg(m.poster_url)
        : resolveImg(m.thumb_url),
    thumb_url: resolveImg(m.thumb_url),
});

export const sanitizeNguonCMovie = (item = {}) => {
    const { categories, countries } = extractNguonCGroups(item.category);
    return {
        _id: item.id || item.slug,
        name: item.name || '',
        origin_name: item.original_name || item.name || '',
        slug: item.slug || '',
        year: item.year || '',
        thumb_url: resolveImg(item.thumb_url_webp || item.thumb_url),
        poster_url: resolveImg(item.poster_url_webp || item.poster_url || item.thumb_url),
        content: item.description || '',
        episode_current: item.current_episode || 'Full',
        quality: item.quality || 'HD',
        lang: item.language || 'Vietsub',
        time: item.time || '',
        actor: typeof item.casts === 'string' ? item.casts.split(',').map(s => s.trim()) : (item.casts || []),
        director: item.director || '',
        category: categories,
        country: countries,
        tmdb: item.tmdb || { id: null, type: null, vote_average: 0, vote_count: 0 },
        imdb: item.imdb || { id: null },
        source: 'nguonc',
        is_nguonc: true,
    };
};

// --- LOGIC LỌC TRÙNG VÀ GỘP PHIM ĐA TẦNG (CHỐNG TRÙNG 100%) ---
export const mergeMovieLists = (vsmovItems = [], nguoncItems = []) => {
    const mergedList = [];
    const tmdbMap = new Map();
    const imdbMap = new Map();
    const titleMap = new Map();

    const registerItem = (item) => {
        mergedList.push(item);
        if (item.tmdb?.id) {
            tmdbMap.set(String(item.tmdb.id).trim(), item);
        }
        if (item.imdb?.id) {
            imdbMap.set(String(item.imdb.id).toLowerCase().trim(), item);
        }
        const yr = item.year || '';
        if (item.name) {
            titleMap.set(`${cleanStr(item.name)}_${yr}`, item);
        }
        const origin = item.origin_name || item.original_name;
        if (origin) {
            const cleanOrigin = cleanStr(origin);
            titleMap.set(`${cleanOrigin}_${yr}`, item);
            if (cleanOrigin.length >= 4) {
                titleMap.set(`origin_${cleanOrigin}`, item);
            }
        }
    };

    const findExisting = (item) => {
        // 1. So khớp TMDB ID (chuyển sang string)
        if (item.tmdb?.id) {
            const k = String(item.tmdb.id).trim();
            if (tmdbMap.has(k)) return tmdbMap.get(k);
        }
        // 2. So khớp IMDB ID
        if (item.imdb?.id) {
            const k = String(item.imdb.id).toLowerCase().trim();
            if (imdbMap.has(k)) return imdbMap.get(k);
        }
        // 3. So khớp Tên + Năm (cả tên chính và tên gốc)
        const yr = item.year || '';
        if (item.name) {
            const k = `${cleanStr(item.name)}_${yr}`;
            if (titleMap.has(k)) return titleMap.get(k);
        }
        const origin = item.original_name || item.origin_name;
        if (origin) {
            const cleanOrigin = cleanStr(origin);
            const k = `${cleanOrigin}_${yr}`;
            if (titleMap.has(k)) return titleMap.get(k);
            if (cleanOrigin.length >= 4 && titleMap.has(`origin_${cleanOrigin}`)) {
                return titleMap.get(`origin_${cleanOrigin}`);
            }
        }
        return null;
    };

    // 1. Nạp Vsmov trước (ưu tiên Vsmov để dùng JWPlayer sạch)
    for (const v of vsmovItems) {
        if (!v || !v.slug) continue;
        registerItem({
            ...sanitizeMovie(v),
            source: 'vsmov',
            primary_slug: v.slug,
            vsmov_slug: v.slug,
        });
    }

    // 2. Nạp Nguồn C: kiểm tra trùng đa tầng
    for (const n of nguoncItems) {
        if (!n || !n.slug) continue;
        const existing = findExisting(n);
        if (existing) {
            // Đã có phim này -> GỘP DỮ LIỆU, KHÔNG TẠO CARD THỨ HAI
            existing.nguonc_slug = n.slug;
            existing.has_nguonc = true;
            if (n.current_episode && (!existing.episode_current || existing.episode_current === 'Full')) {
                existing.episode_current = n.current_episode;
            }
        } else {
            // Phim chỉ có bên Nguồn C -> thêm vào danh sách
            const sanitized = sanitizeNguonCMovie(n);
            registerItem({
                ...sanitized,
                primary_slug: n.slug,
                nguonc_slug: n.slug,
            });
        }
    }

    return mergedList;
};

// Chuẩn hóa và tính toán phân trang động khi gộp cả 2 nguồn
const normalizeMergedList = (vRes, nRes, titlePage, page = 1) => {
    const vItems = (vRes?.items || vRes?.data?.items || []).map(sanitizeMovie);
    const nItems = nRes?.items || [];
    const items = mergeMovieLists(vItems, nItems);

    const vTotalPages = vRes?.pagination?.totalPages || vRes?.data?.params?.pagination?.totalPages || 0;
    const nTotalPages = nRes?.paginate?.total_page || 0;
    const totalPages = Math.max(vTotalPages, nTotalPages, 1);

    const vTotalItems = vRes?.pagination?.totalItems || vRes?.data?.params?.pagination?.totalItems || 0;
    const nTotalItems = nRes?.paginate?.total_items || 0;
    const totalItems = Math.max(vTotalItems, nTotalItems, items.length);

    const pagination = {
        totalItems,
        totalItemsPerPage: vRes?.pagination?.totalItemsPerPage || nRes?.paginate?.items_per_page || 24,
        currentPage: page,
        totalPages,
    };

    return {
        data: {
            items,
            titlePage: titlePage || vRes?.data?.titlePage || 'Danh sách phim',
            params: { pagination },
        },
    };
};

// BẢNG ÁNH XẠ TOÀN DIỆN DANH MỤC & THỂ LOẠI GIỮA VSMOV VÀ NGUỒN C
const VSMOV_REMAP = {
    'danh-sach/hoat-hinh': { type: 'the-loai', slug: 'hoat-hinh' },
    'danh-sach/tv-shows': { type: 'danh-sach', slug: 'phim-bo' },
    'the-loai/tv-shows': { type: 'danh-sach', slug: 'phim-bo' },
    'the-loai/tinh-cam': { type: 'the-loai', slug: 'lang-man' },
};

const NGUONC_REMAP = {
    // Thể loại lệch slug
    'the-loai/vien-tuong': 'the-loai/khoa-hoc-vien-tuong',
    'the-loai/khoa-hoc-vien-tuong': 'the-loai/khoa-hoc-vien-tuong',
    'the-loai/hai-huoc': 'the-loai/phim-hai',
    'the-loai/hai': 'the-loai/phim-hai',
    'the-loai/phim-hai': 'the-loai/phim-hai',
    'the-loai/tinh-cam': 'the-loai/tinh-cam',
    'the-loai/lang-man': 'the-loai/lang-man',
    'the-loai/hoat-hinh': 'the-loai/hoat-hinh',
    // Quốc gia lệch slug
    'quoc-gia/au-my': 'quoc-gia/my',
    'quoc-gia/my': 'quoc-gia/my',
    // Danh sách
    'danh-sach/phim-le': 'danh-sach/phim-le',
    'danh-sach/phim-bo': 'danh-sach/phim-bo',
    'danh-sach/tv-shows': 'danh-sach/tv-shows',
    'danh-sach/hoat-hinh': 'danh-sach/hoat-hinh',
    'danh-sach/phim-moi': 'danh-sach/phim-moi-cap-nhat',
    'danh-sach/phim-moi-cap-nhat': 'danh-sach/phim-moi-cap-nhat',
};

const CATALOG_PAGE_SIZE = 36;
const VSMOV_LIMIT_TYPES = new Set(['the-loai', 'quoc-gia', 'nam']);
const NGUONC_PAGE_SIZE = 10;
const MULTI_CAT_CACHE_TTL_MS = 5 * 60 * 1000;
const multiCatCache = new Map();

const extractVsmovItems = (res) => (res?.items || res?.data?.items || []).map(sanitizeMovie);
const extractVsmovPagination = (res) => res?.pagination || res?.data?.params?.pagination || null;

const resolveVsmovEndpoint = (type, slug) => {
    if (type === 'nam') return { type: 'nam', slug, url: `/nam/${slug}`, fixedSize: 24 };
    const key = `${type}/${slug}`;
    const remapped = VSMOV_REMAP[key];
    const finalType = remapped?.type || type;
    const finalSlug = remapped?.slug || slug;
    const url = `/${finalType}/${finalSlug}`;
    const fixedSize = (finalSlug === 'phim-le' || finalSlug === 'phim-bo') && finalType === 'danh-sach' ? 20 : 24;
    return { type: finalType, slug: finalSlug, url, fixedSize };
};

const mapUiTypeToVsmov = (t) => {
    if (!t) return undefined;
    if (t === 'phim-le') return 'single';
    if (t === 'phim-bo') return 'series';
    if (t === 'single' || t === 'series') return t;
    return undefined;
};

const buildSliceFromOffset = (items, offset, count = CATALOG_PAGE_SIZE) => {
    return items.slice(offset, offset + count);
};

// Thực thi các hàm async theo từng lô nhỏ (giới hạn concurrency để tránh timeout upstream)
const runInBatches = async (tasks, concurrency = 4) => {
    const results = new Array(tasks.length);
    for (let i = 0; i < tasks.length; i += concurrency) {
        const chunk = tasks.slice(i, i + concurrency);
        const settled = await Promise.allSettled(chunk.map((fn) => fn()));
        settled.forEach((res, idx) => {
            results[i + idx] = res.status === 'fulfilled' ? res.value : [];
        });
    }
    return results;
};

// Trộn xen kẽ (round-robin) nhiều mảng phim rồi khử trùng theo slug để trang đầu hiện đều mọi quốc gia & năm đã chọn
const interleaveUniqueMovies = (lists, filterYearsSet = null) => {
    const maxLen = Math.max(0, ...lists.map((l) => l.length));
    const seen = new Set();
    const out = [];
    for (let idx = 0; idx < maxLen; idx++) {
        for (const list of lists) {
            const item = list[idx];
            if (!item?.slug || seen.has(item.slug)) continue;
            if (filterYearsSet && !filterYearsSet.has(String(item.year))) continue;
            seen.add(item.slug);
            out.push({
                ...item,
                source: item.source || 'vsmov',
                primary_slug: item.primary_slug || item.slug,
                vsmov_slug: item.vsmov_slug || item.slug,
            });
        }
    }
    return out;
};

// Bộ lọc đa chiều: Đa Thể loại (AND) × Đa Quốc gia (OR) × Đa Năm (OR) × Loại hình
const fetchMultiFilterCatalog = async (filterParams, page) => {
    const cleanCats = [...new Set((filterParams.categories || []).map((c) => String(c || '').trim()).filter(Boolean))];
    const cleanCountries = [...new Set((filterParams.countries || []).map((c) => String(c || '').trim()).filter(Boolean))];
    const cleanYears = [...new Set((filterParams.years || []).map((y) => String(y || '').trim()).filter(Boolean))];
    const mappedType = mapUiTypeToVsmov(filterParams.type);
    const isAnimeType = filterParams.type === 'hoat-hinh';

    const effCats = isAnimeType && cleanCats.length > 0 && !cleanCats.includes('hoat-hinh')
        ? ['hoat-hinh', ...cleanCats]
        : cleanCats;

    const cacheKey = JSON.stringify({
        cats: [...effCats].sort(),
        countries: [...cleanCountries].sort(),
        years: [...cleanYears].sort(),
        type: mappedType || (isAnimeType ? 'hoat-hinh' : ''),
    });

    const cached = multiCatCache.get(cacheKey);
    let matchedItems = null;

    if (cached && (Date.now() - cached.ts < MULTI_CAT_CACHE_TTL_MS)) {
        matchedItems = cached.items;
    } else {
        const cTargets = cleanCountries.length > 0 ? cleanCountries : [null];
        const yTargets = cleanYears.length > 0 ? cleanYears : [null];
        const pairs = [];
        for (const c of cTargets) {
            for (const y of yTargets) {
                pairs.push({ country: c, year: y });
            }
        }

        // Tự động điều chỉnh số trang tối đa mỗi cặp để tổng số request hợp lý (< ~2s)
        const maxPagesPerPair = pairs.length === 1
            ? 5
            : (pairs.length <= 3 ? 3 : (pairs.length <= 6 ? 2 : 1));

        const fetchPairOnEndpoint = async (baseUrl, extraQuery) => {
            const firstRes = await client
                .get(baseUrl, { params: { page: 1, limit: 100, ...extraQuery } })
                .then((r) => r.data)
                .catch(() => null);
            const firstItems = extractVsmovItems(firstRes);
            const pag = extractVsmovPagination(firstRes);
            const totalPages = Math.min(pag?.totalPages || 1, maxPagesPerPair);
            if (totalPages <= 1) return firstItems;

            const extraTasks = Array.from({ length: totalPages - 1 }, (_, i) => () =>
                client
                    .get(baseUrl, { params: { page: i + 2, limit: 100, ...extraQuery } })
                    .then((r) => extractVsmovItems(r.data))
                    .catch(() => [])
            );
            const restLists = await runInBatches(extraTasks, 3);
            return [...firstItems, ...restLists.flat()];
        };

        const yearsFilterSet = cleanYears.length > 0 ? new Set(cleanYears) : null;

        if (effCats.length > 0) {
            // Có ít nhất 1 thể loại: hợp theo (country, year) cho từng thể loại, rồi giao các thể loại (AND)
            const catTasks = effCats.map((catSlug) => async () => {
                const { url } = resolveVsmovEndpoint('the-loai', catSlug);
                const pairLists = await runInBatches(
                    pairs.map(({ country, year }) => () => {
                        const q = {};
                        if (country) q.country = country;
                        if (year) q.year = year;
                        if (mappedType) q.type = mappedType;
                        return fetchPairOnEndpoint(url, q);
                    }),
                    4
                );
                return interleaveUniqueMovies(pairLists, yearsFilterSet);
            });

            const pools = await runInBatches(catTasks, 2);
            const slugSets = pools.slice(1).map((pool) => new Set(pool.map((m) => m.slug)));
            const seen = new Set();
            matchedItems = (pools[0] || []).filter((item) => {
                if (!item?.slug || seen.has(item.slug)) return false;
                if (yearsFilterSet && !yearsFilterSet.has(String(item.year))) return false;
                const inAll = slugSets.every((s) => s.has(item.slug));
                if (inAll) seen.add(item.slug);
                return inAll;
            });
        } else {
            // Không chọn thể loại: hợp theo (Quốc gia, Năm, Loại hình)
            const pairTasks = pairs.map(({ country, year }) => () => {
                if (isAnimeType) {
                    const q = {};
                    if (country) q.country = country;
                    if (year) q.year = year;
                    return fetchPairOnEndpoint('/the-loai/hoat-hinh', q);
                }
                if (country) {
                    const q = {};
                    if (year) q.year = year;
                    if (mappedType) q.type = mappedType;
                    return fetchPairOnEndpoint(`/quoc-gia/${country}`, q);
                }
                if (year) {
                    const q = {};
                    if (mappedType) q.type = mappedType;
                    return fetchPairOnEndpoint(`/nam/${year}`, q);
                }
                return Promise.resolve([]);
            });

            const pairLists = await runInBatches(pairTasks, 4);
            matchedItems = interleaveUniqueMovies(pairLists, yearsFilterSet);
        }

        multiCatCache.set(cacheKey, { items: matchedItems, ts: Date.now() });
    }

    const totalItems = matchedItems.length;
    const totalPages = Math.max(Math.ceil(totalItems / CATALOG_PAGE_SIZE), 1);
    const start = (page - 1) * CATALOG_PAGE_SIZE;
    return {
        data: {
            items: matchedItems.slice(start, start + CATALOG_PAGE_SIZE),
            titlePage: 'Bộ lọc nâng cao',
            params: {
                pagination: {
                    totalItems,
                    totalItemsPerPage: CATALOG_PAGE_SIZE,
                    currentPage: page,
                    totalPages,
                },
            },
        },
    };
};

// Engine phân trang gộp 2 nguồn Vsmov + Nguồn C dùng chung cho Catalog và SearchPage (chuẩn 36 phim/trang)
const fetchDualSourcePage = async ({
    vsmovUrl,
    vsmovParams = {},
    nguoncUrl,
    nguoncParams = {},
    page = 1,
    supportsLimit = true,
    fixedVsmovSize = 24,
    titlePage = 'Danh sách phim',
}) => {
    const safePage = Math.max(1, Number(page) || 1);
    const vStep = supportsLimit ? 28 : fixedVsmovSize;
    const nPagesPerMixed = supportsLimit ? 1 : 2;
    const nStep = nPagesPerMixed * NGUONC_PAGE_SIZE;

    const vFetchParams = supportsLimit
        ? { page: safePage, limit: vStep, ...vsmovParams }
        : { page: safePage, ...vsmovParams };
    const nPageIndices = Array.from({ length: nPagesPerMixed }, (_, i) => (safePage - 1) * nPagesPerMixed + i + 1);

    const [vFirstRes, ...nFirstResList] = await Promise.allSettled([
        client.get(vsmovUrl, { params: vFetchParams }),
        ...nPageIndices.map((np) => nguoncClient.get(nguoncUrl, { params: { page: np, ...nguoncParams } })),
    ]);

    const vData = vFirstRes.status === 'fulfilled' ? vFirstRes.value.data : null;
    const vPag = extractVsmovPagination(vData) || {};
    const vTotalItems = Number(vPag.totalItems || 0);
    const vTotalPages = Number(vPag.totalPages || Math.ceil(vTotalItems / vStep) || 0);

    const firstNValid = nFirstResList.find((r) => r.status === 'fulfilled' && r.value?.data?.paginate);
    const nPag = firstNValid ? firstNValid.value.data.paginate : null;
    const nTotalItems = Number(nPag?.total_items || 0);
    const nTotalPages = Number(nPag?.total_page || Math.ceil(nTotalItems / NGUONC_PAGE_SIZE) || 0);

    const vMaxMixed = vTotalPages || (extractVsmovItems(vData).length > 0 ? 1 : 0);
    const nMaxMixed = nTotalPages > 0 ? Math.ceil(nTotalPages / nPagesPerMixed) : 0;
    const mixedPages = (vMaxMixed > 0 && nMaxMixed > 0) ? Math.min(vMaxMixed, nMaxMixed) : 0;

    let finalItems = [];
    const resolvedTitle = titlePage || vData?.data?.titlePage || vData?.titlePage || 'Danh sách phim';

    if (mixedPages > 0 && safePage <= mixedPages) {
        const vRaw = vData?.items || vData?.data?.items || [];
        let nRaw = nFirstResList.flatMap((r) => (r.status === 'fulfilled' ? (r.value.data?.items || []) : []));
        let merged = mergeMovieLists(vRaw, nRaw);

        const nextNPage = nPageIndices[nPageIndices.length - 1] + 1;
        if (merged.length < CATALOG_PAGE_SIZE && nextNPage <= nTotalPages) {
            try {
                const extraN = await nguoncClient.get(nguoncUrl, { params: { page: nextNPage, ...nguoncParams } });
                if (extraN.data?.items?.length) {
                    nRaw = [...nRaw, ...extraN.data.items];
                    merged = mergeMovieLists(vRaw, nRaw);
                }
            } catch { /* bỏ qua nếu trang phụ lỗi */ }
        }
        finalItems = merged.slice(0, CATALOG_PAGE_SIZE);
    } else if (vTotalPages >= nMaxMixed && (mixedPages === 0 ? vTotalPages > 0 : safePage <= vMaxMixed + Math.ceil(Math.max(0, vTotalItems - mixedPages * vStep) / CATALOG_PAGE_SIZE))) {
        if (supportsLimit) {
            const vRemainingBefore = mixedPages * vStep;
            const lateVIdx = safePage - mixedPages - 1;
            const startGlobalV = vRemainingBefore + lateVIdx * CATALOG_PAGE_SIZE;
            const targetPageV = Math.floor(startGlobalV / CATALOG_PAGE_SIZE) + 1;
            const offsetInTarget = startGlobalV % CATALOG_PAGE_SIZE;
            const pagesToFetch = offsetInTarget === 0 ? [targetPageV] : [targetPageV, targetPageV + 1];

            const vLateRes = await Promise.allSettled(
                pagesToFetch.map((vp) => client.get(vsmovUrl, { params: { page: vp, limit: CATALOG_PAGE_SIZE, ...vsmovParams } }))
            );
            const pool = vLateRes.flatMap((r) => (r.status === 'fulfilled' ? extractVsmovItems(r.value.data) : []));
            finalItems = buildSliceFromOffset(pool, offsetInTarget, CATALOG_PAGE_SIZE).map((m) => ({
                ...m,
                source: 'vsmov',
                primary_slug: m.slug,
                vsmov_slug: m.slug,
            }));
        } else {
            const vConsumed = mixedPages * vStep;
            const lateVIdx = safePage - mixedPages - 1;
            const startGlobalV = vConsumed + lateVIdx * CATALOG_PAGE_SIZE;
            const endGlobalV = startGlobalV + CATALOG_PAGE_SIZE;
            const startPageV = Math.floor(startGlobalV / vStep) + 1;
            const endPageV = Math.ceil(endGlobalV / vStep);
            const pagesToFetch = Array.from({ length: endPageV - startPageV + 1 }, (_, i) => startPageV + i);

            const vLateRes = await Promise.allSettled(
                pagesToFetch.map((vp) => client.get(vsmovUrl, { params: { page: vp, ...vsmovParams } }))
            );
            const pool = vLateRes.flatMap((r) => (r.status === 'fulfilled' ? extractVsmovItems(r.value.data) : []));
            const localOffset = startGlobalV - (startPageV - 1) * vStep;
            finalItems = buildSliceFromOffset(pool, localOffset, CATALOG_PAGE_SIZE).map((m) => ({
                ...m,
                source: 'vsmov',
                primary_slug: m.slug,
                vsmov_slug: m.slug,
            }));
        }
    } else if (nTotalPages > 0) {
        const nConsumed = mixedPages * nStep;
        const lateNIdx = safePage - mixedPages - 1;
        const startGlobalN = nConsumed + lateNIdx * CATALOG_PAGE_SIZE;
        const endGlobalN = startGlobalN + CATALOG_PAGE_SIZE;
        const startPageN = Math.floor(startGlobalN / NGUONC_PAGE_SIZE) + 1;
        const endPageN = Math.min(Math.ceil(endGlobalN / NGUONC_PAGE_SIZE), nTotalPages);

        if (startPageN <= nTotalPages) {
            const bufferEndPageN = Math.min(endPageN + 1, nTotalPages);
            const pagesToFetch = Array.from({ length: bufferEndPageN - startPageN + 1 }, (_, i) => startPageN + i);
            const nLateRes = await Promise.allSettled(
                pagesToFetch.map((np) => nguoncClient.get(nguoncUrl, { params: { page: np, ...nguoncParams } }))
            );
            const pool = nLateRes.flatMap((r) => (r.status === 'fulfilled' ? (r.value.data?.items || []) : []));
            const dedupedPool = mergeMovieLists([], pool);
            const rawOffset = startGlobalN - (startPageN - 1) * NGUONC_PAGE_SIZE;
            const safeOffset = dedupedPool.length > CATALOG_PAGE_SIZE
                ? Math.min(rawOffset, dedupedPool.length - CATALOG_PAGE_SIZE)
                : 0;
            finalItems = buildSliceFromOffset(dedupedPool, safeOffset, CATALOG_PAGE_SIZE);
        }
    }

    let totalPages = 1;
    let totalItems = finalItems.length;
    if (mixedPages > 0) {
        const vRemain = Math.max(0, vTotalItems - mixedPages * vStep);
        const nRemain = Math.max(0, nTotalItems - mixedPages * nStep);
        const tailRemain = Math.max(vRemain, nRemain);
        totalPages = Math.max(mixedPages + Math.ceil(tailRemain / CATALOG_PAGE_SIZE), 1);
        totalItems = mixedPages * CATALOG_PAGE_SIZE + tailRemain;
    } else if (vTotalItems > 0) {
        totalPages = Math.max(Math.ceil(vTotalItems / CATALOG_PAGE_SIZE), 1);
        totalItems = vTotalItems;
    } else if (nTotalItems > 0) {
        totalPages = Math.max(Math.ceil(nTotalItems / CATALOG_PAGE_SIZE), 1);
        totalItems = nTotalItems;
    }

    return {
        data: {
            items: finalItems,
            titlePage: resolvedTitle,
            params: {
                pagination: {
                    totalItems,
                    totalItemsPerPage: CATALOG_PAGE_SIZE,
                    currentPage: safePage,
                    totalPages,
                },
            },
        },
    };
};

// --- CORE SERVICES ---

// 1. Lấy chi tiết phim — Gộp song song Vsmov & Nguồn C + ĐỐI SOÁT CHÉO TMDB ID
export const getMovieDetail = async (slug) => {
    try {
        const cleanSlug = slug.replace(/^player-/, '');

        // Gọi song song cả Vsmov và Nguồn C theo slug ban đầu
        const [vsmovRes, nguoncRes] = await Promise.allSettled([
            client.get(`/phim/${cleanSlug}`),
            nguoncClient.get(`/film/${cleanSlug}`)
        ]);

        let vData = (vsmovRes.status === 'fulfilled' && vsmovRes.value.data?.status) ? vsmovRes.value.data : null;
        let nMovie = (nguoncRes.status === 'fulfilled' && nguoncRes.value.data?.status === 'success' && nguoncRes.value.data?.movie) ? nguoncRes.value.data.movie : null;

        // --- ĐỐI SOÁT CHÉO THÔNG MINH ---
        // TH 1: Vsmov có phim, nhưng Nguồn C theo slug bị 404 (ví dụ Vsmov là dao-hai-tac, Nguồn C là one-piece)
        if (vData?.movie && !nMovie) {
            const vMovie = vData.movie;
            const targetTmdb = String(vMovie.tmdb?.id || '').trim();
            const originSlug = vMovie.origin_name ? slugifyText(vMovie.origin_name) : null;

            // Thử gọi Nguồn C bằng origin_name slug (ví dụ 'One Piece' -> 'one-piece')
            if (originSlug && originSlug !== cleanSlug) {
                try {
                    const slugRes = await nguoncClient.get(`/film/${originSlug}`);
                    if (slugRes.data?.status === 'success' && slugRes.data?.movie) {
                        nMovie = slugRes.data.movie;
                    }
                } catch { /* Bỏ qua */ }
            }

            // Nếu vẫn chưa tìm ra, tìm kiếm trên Nguồn C bằng tên hoặc tên gốc, khớp theo TMDB ID
            if (!nMovie) {
                try {
                    const kw = vMovie.origin_name || vMovie.name;
                    const searchRes = await nguoncClient.get('/films/search', { params: { keyword: kw } });
                    const items = searchRes.data?.items || [];
                    let matchedSlug = null;

                    for (const it of items) {
                        const itTmdb = String(it.tmdb?.id || '').trim();
                        if (targetTmdb && itTmdb && targetTmdb === itTmdb) {
                            matchedSlug = it.slug;
                            break;
                        }
                    }

                    if (matchedSlug) {
                        const detailRes = await nguoncClient.get(`/film/${matchedSlug}`);
                        if (detailRes.data?.status === 'success' && detailRes.data?.movie) {
                            nMovie = detailRes.data.movie;
                        }
                    }
                } catch { /* Bỏ qua nếu tìm kiếm fallback thất bại */ }
            }
        }

        // TH 2: Nguồn C có phim, nhưng Vsmov theo slug bị 404 (ví dụ Nguồn C là one-piece, Vsmov là dao-hai-tac)
        if (nMovie && !vData?.movie) {
            const targetTmdb = String(nMovie.tmdb?.id || '').trim();
            const originSlug = nMovie.original_name ? slugifyText(nMovie.original_name) : null;

            if (originSlug && originSlug !== cleanSlug) {
                try {
                    const slugRes = await client.get(`/phim/${originSlug}`);
                    if (slugRes.data?.status && slugRes.data?.movie) {
                        vData = slugRes.data;
                    }
                } catch { /* Bỏ qua */ }
            }

            if (!vData?.movie) {
                try {
                    const kw = nMovie.name || nMovie.original_name;
                    const searchRes = await client.get('/tim-kiem', { params: { keyword: kw } });
                    const items = searchRes.data?.items || searchRes.data?.data?.items || [];
                    let matchedSlug = null;

                    for (const it of items) {
                        const itTmdb = String(it.tmdb?.id || '').trim();
                        if (targetTmdb && itTmdb && targetTmdb === itTmdb) {
                            matchedSlug = it.slug;
                            break;
                        }
                    }

                    if (matchedSlug) {
                        const detailRes = await client.get(`/phim/${matchedSlug}`);
                        if (detailRes.data?.status && detailRes.data?.movie) {
                            vData = detailRes.data;
                        }
                    }
                } catch { /* Bỏ qua */ }
            }
        }

        if (!vData && !nMovie) {
            return { status: false, msg: 'Không tìm thấy phim' };
        }

        let movieObj = null;
        let episodes = [];

        // 1. Nếu Vsmov có phim: lấy Vsmov làm nguồn chính (ưu tiên JWPlayer)
        if (vData?.movie) {
            movieObj = sanitizeMovie(vData.movie);
            if (!movieObj.tmdb) movieObj.tmdb = { vote_average: 0, vote_count: 0 };

            // Server từ Vsmov (lọc bỏ server rỗng không có tập phát)
            episodes = (vData.episodes || []).map((sv) => ({
                server_name: typeof sv.server_name === 'string'
                    ? sv.server_name.replace(/\s+/g, ' ').trim()
                    : (sv.server_name || 'Vietsub #1'),
                server_data: sortEpisodesNaturally((sv.server_data || []).map((ep) => ({
                    ...ep,
                    link_m3u8: ep.link_m3u8 || null,
                    is_nguonc: false,
                    source: 'vsmov',
                }))),
            })).filter((sv) => sv.server_data.length > 0);

            // Bổ sung các server dự phòng từ Nguồn C (bao gồm cả server Lồng Tiếng nếu có)
            if (nMovie?.episodes && Array.isArray(nMovie.episodes)) {
                nMovie.episodes.forEach((nSv, idx) => {
                    const svName = nSv.server_name || `Nguồn C #${idx + 1}`;
                    const customName = svName.toLowerCase().includes('lồng tiếng') 
                        ? `Lồng Tiếng (Dự phòng Nguồn C)` 
                        : `Dự phòng Nguồn C (#${idx + 1})`;

                    episodes.push({
                        server_name: customName,
                        server_data: sortEpisodesNaturally((nSv.items || []).map((ep) => ({
                            name: String(ep.name),
                            slug: ep.slug || `tap-${ep.name}`,
                            filename: ep.name,
                            link_embed: ep.embed || '',
                            link_m3u8: null,
                            is_nguonc: true,
                            source: 'nguonc',
                        }))),
                    });
                });
            }
        } 
        // 2. Nếu Vsmov không có (hoặc 404), lấy Nguồn C làm nguồn phát
        else if (nMovie) {
            movieObj = sanitizeNguonCMovie(nMovie);

            episodes = (nMovie.episodes || []).map((nSv, idx) => ({
                server_name: nSv.server_name ? `${nSv.server_name} (Nguồn C)` : `Nguồn C #${idx + 1}`,
                server_data: sortEpisodesNaturally((nSv.items || []).map((ep) => ({
                    name: String(ep.name),
                    slug: ep.slug || `tap-${ep.name}`,
                    filename: ep.name,
                    link_embed: ep.embed || '',
                    link_m3u8: null,
                    is_nguonc: true,
                    source: 'nguonc',
                }))),
            }));
        }

        if (movieObj) {
            if (movieObj.episode_current) {
                episodeCache.set(cleanSlug, movieObj.episode_current);
                persistEpCache();
                notifyEpListeners(cleanSlug, movieObj.episode_current);
            }
            return { status: true, movie: movieObj, episodes };
        }

        return { status: false, msg: 'Không tìm thấy phim' };
    } catch (error) {
        console.error('Lỗi lấy chi tiết phim:', error);
        return { status: false, msg: 'Lỗi kết nối Server' };
    }
};

// 2. Trang chủ — Gọi song song cả 2 nguồn, lọc trùng
export const getHomeData = async () => {
    try {
        const [vsmovRes, nguoncRes] = await Promise.allSettled([
            client.get('/danh-sach/phim-moi-cap-nhat', { params: { page: 1 } }),
            nguoncClient.get('/films/phim-moi-cap-nhat', { params: { page: 1 } })
        ]);

        const vData = vsmovRes.status === 'fulfilled' ? vsmovRes.value.data : null;
        const nData = nguoncRes.status === 'fulfilled' ? nguoncRes.value.data : null;

        return normalizeMergedList(vData, nData, 'Phim Mới Cập Nhật', 1);
    } catch {
        return null;
    }
};

// 3. Danh sách phim theo slug / thể loại / quốc gia / năm — Bộ lọc đa chiều & chuẩn 36 phim/trang (6x6)
export const getMoviesBySlug = async (slug, page = 1, type = 'danh-sach', filterParams = {}) => {
    try {
        const safePage = Math.max(1, Number(page) || 1);

        const hasMultiDimension =
            (Array.isArray(filterParams.categories) && filterParams.categories.length > 1) ||
            (Array.isArray(filterParams.countries) && filterParams.countries.length > 1) ||
            (Array.isArray(filterParams.years) && filterParams.years.length > 1);

        // A. Đa thể loại / Đa quốc gia / Đa năm -> bộ lọc đa chiều trên Vsmov (36 phim/trang)
        if (hasMultiDimension) {
            return await fetchMultiFilterCatalog(filterParams, safePage);
        }

        const vsmovTarget = resolveVsmovEndpoint(type, slug);
        const supportsLimit = VSMOV_LIMIT_TYPES.has(vsmovTarget.type);

        // Chuẩn hóa query params gửi lên Vsmov (tương thích cả dạng đơn lẫn mảng 1 phần tử)
        const singleCountry = filterParams.country || filterParams.countries?.[0] || '';
        const singleYear = filterParams.year || filterParams.years?.[0] || '';
        const vsmovQuery = {};
        if (singleCountry) vsmovQuery.country = singleCountry;
        if (singleYear) vsmovQuery.year = String(singleYear);
        const mappedType = mapUiTypeToVsmov(filterParams.type);
        if (mappedType) vsmovQuery.type = mappedType;

        const hasSecondaryFilter = Boolean(
            singleCountry || singleYear || mappedType || filterParams.category
        );

        // B. Khi có bộ lọc kết hợp -> CHỈ dùng Vsmov (Nguồn C bỏ qua query ?year=&country=&type=)
        if (hasSecondaryFilter && supportsLimit) {
            const res = await client.get(vsmovTarget.url, {
                params: { page: safePage, limit: CATALOG_PAGE_SIZE, ...vsmovQuery },
            });
            const vData = res.data;
            let items = extractVsmovItems(vData).map((m) => ({
                ...m,
                source: 'vsmov',
                primary_slug: m.slug,
                vsmov_slug: m.slug,
            }));
            if (vsmovQuery.year) {
                items = items.filter((m) => String(m.year) === String(vsmovQuery.year));
            }
            const pag = extractVsmovPagination(vData) || {};
            const totalItems = Number(pag.totalItems ?? items.length);
            const totalPages = Math.max(Number(pag.totalPages || Math.ceil(totalItems / CATALOG_PAGE_SIZE)), 1);
            return {
                data: {
                    items,
                    titlePage: vData?.data?.titlePage || vData?.titlePage || 'Danh sách phim',
                    params: {
                        pagination: {
                            totalItems,
                            totalItemsPerPage: CATALOG_PAGE_SIZE,
                            currentPage: safePage,
                            totalPages,
                        },
                    },
                },
            };
        }

        // C. Danh mục đơn / Trang chủ thể loại -> Gộp Vsmov + Nguồn C theo lát cắt 36 phim/trang
        const nguoncPath = type === 'nam'
            ? `nam-phat-hanh/${slug}`
            : (NGUONC_REMAP[`${type}/${slug}`] || `${type}/${slug}`);

        const result = await fetchDualSourcePage({
            vsmovUrl: vsmovTarget.url,
            vsmovParams: vsmovQuery,
            nguoncUrl: `/films/${nguoncPath}`,
            page: safePage,
            supportsLimit,
            fixedVsmovSize: vsmovTarget.fixedSize,
        });

        if (vsmovQuery.year && result?.data?.items) {
            result.data.items = result.data.items.filter((m) => String(m.year) === String(vsmovQuery.year));
        }
        return result;
    } catch {
        return null;
    }
};

let menuCache = null;
export const getMenuData = async () => {
    if (menuCache) return menuCache;
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const [theLoai, quocGia] = await Promise.all([
                client.get('/the-loai'),
                client.get('/quoc-gia')
            ]);
            menuCache = {
                theLoai: theLoai.data?.data?.items || theLoai.data?.items || [],
                quocGia: quocGia.data?.data?.items || quocGia.data?.items || []
            };
            return menuCache;
        } catch (error) {
            lastError = error;
            if (attempt < 2) await new Promise(r => setTimeout(r, 1000));
        }
    }
    console.error('Lỗi tải menu:', lastError);
    return null;
};

// 4. Tìm kiếm — Tìm kiếm đồng thời cả hai API (dùng chung engine phân trang 36 phim/trang)
export const searchMovies = async (keyword, page = 1) => {
    try {
        return await fetchDualSourcePage({
            vsmovUrl: '/tim-kiem',
            vsmovParams: { keyword },
            nguoncUrl: '/films/search',
            nguoncParams: { keyword },
            page,
            supportsLimit: true,
            titlePage: `Tìm kiếm: ${keyword}`,
        });
    } catch {
        return null;
    }
};

export const getMoviePeoples = async (slug) => {
    try {
        const cleanSlug = slug.replace(/^player-/, '');
        const response = await client.get(`/phim/${cleanSlug}/peoples`);
        return response.data?.data?.peoples || [];
    } catch { return []; }
};

export const getMovieImages = async (slug) => {
    try {
        const cleanSlug = slug.replace(/^player-/, '');
        const response = await client.get(`/phim/${cleanSlug}/images`);
        return response.data?.data || [];
    } catch { return []; }
};
