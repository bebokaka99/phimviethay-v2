const db = require('../config/database');
const { generateGeminiJson } = require('../utils/aiClient');
const { calculateLevel } = require('../utils/levelUtils');

const MOOD_MAP = {
    happy: { label: 'Muốn cười sảng khoái', path: '/the-loai/hai-huoc', petMood: 'excited' },
    action: { label: 'Hành động / Kịch tính', path: '/the-loai/hanh-dong', petMood: 'excited' },
    chill: { label: 'Nhẹ nhàng / Chữa lành', path: '/the-loai/tinh-cam', petMood: 'idle_popcorn' },
    thriller: { label: 'Kinh dị / Bí ẩn', path: '/the-loai/kinh-di', petMood: 'scared' },
    night: { label: 'Cày phim bộ xuyên đêm', path: '/danh-sach/phim-bo', petMood: 'sleepy' },
    anime: { label: 'Hoạt hình / Anime', path: '/the-loai/hoat-hinh', petMood: 'excited' },
    surprise: { label: 'Ngẫu nhiên đổi gió', path: '/danh-sach/phim-moi', petMood: 'greeting' },
};

const VALID_PET_SPECIES = {
    cat: { speciesLabel: 'mèo mướp vàng', defaultName: 'Bé Cam' },
    dog: { speciesLabel: 'cún mực đáng yêu', defaultName: 'Bé Mực' },
    rabbit: { speciesLabel: 'thỏ trắng tai dài', defaultName: 'Bé Bông' },
    panda: { speciesLabel: 'gấu trúc mũm mĩm', defaultName: 'Bé Đậu' },
};

const VALID_PET_MOODS = new Set([
    'idle_popcorn',
    'greeting',
    'curious_pause',
    'sleepy',
    'excited',
    'scared',
    'sad',
    'talking',
]);

const catalogCache = new Map();
const CATALOG_TTL_MS = 15 * 60 * 1000;

function formatSeconds(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(rem)}` : `${m}:${pad(rem)}`;
}

function getTimeGreeting(hour) {
    const h = Number.isFinite(Number(hour)) ? Number(hour) : new Date().getHours();
    if (h >= 22 || h < 5) return 'Khuya rồi đó';
    if (h < 11) return 'Chào buổi sáng';
    if (h < 14) return 'Nghỉ trưa thư giãn nhé';
    if (h < 18) return 'Chào buổi chiều';
    return 'Tối nay xem gì nào';
}

function normalizeImageUrl(thumb, cdnBase) {
    if (!thumb) return '';
    if (/^https?:\/\//i.test(thumb)) return thumb;
    const base = (cdnBase || 'https://img.vsmov.com/uploads/movies/').replace(/\/+$/, '');
    return `${base}/${String(thumb).replace(/^\/+/, '')}`;
}

async function fetchVsmovCandidates(path, customQuery = '') {
    const cleanQuery = String(customQuery || '').trim().slice(0, 60);
    const cacheKey = cleanQuery ? `search:${cleanQuery.toLowerCase()}` : `path:${path}`;
    const now = Date.now();
    const cached = catalogCache.get(cacheKey);
    if (cached && now - cached.ts < CATALOG_TTL_MS) {
        return cached.items;
    }

    const urlsToTry = cleanQuery
        ? [`https://vsmov.com/api/tim-kiem?keyword=${encodeURIComponent(cleanQuery)}`, `https://vsmov.com/api${path}?page=1`]
        : [`https://vsmov.com/api${path}?page=1`, 'https://vsmov.com/api/danh-sach/phim-moi?page=1'];

    for (const url of urlsToTry) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
            const r = await fetch(url, { signal: controller.signal });
            if (!r.ok) continue;
            const json = await r.json();
            const rawItems = json?.data?.items || json?.items || [];
            const cdnBase = json?.data?.APP_DOMAIN_CDN_IMAGE || 'https://img.vsmov.com';
            const mapped = rawItems
                .filter((m) => m?.slug && m?.name)
                .slice(0, 12)
                .map((m) => ({
                    slug: String(m.slug),
                    name: String(m.name),
                    origin_name: m.origin_name ? String(m.origin_name) : '',
                    thumb_url: normalizeImageUrl(m.thumb_url || m.poster_url, cdnBase),
                    year: m.year || '',
                    quality: m.quality || 'HD',
                    episode_current: m.episode_current || '',
                    categories: Array.isArray(m.category) ? m.category.map((c) => c.name).slice(0, 3) : [],
                }));
            if (mapped.length > 0) {
                catalogCache.set(cacheKey, { ts: now, items: mapped });
                return mapped;
            }
        } catch {
            // thử endpoint kế tiếp
        } finally {
            clearTimeout(timer);
        }
    }

    return [];
}

async function getUserContext(userId) {
    if (!userId) return null;
    try {
        const [[userRow]] = await db.query(
            'SELECT fullname, username, exp, theme FROM users WHERE id = ? LIMIT 1',
            [userId]
        );
        if (!userRow) return null;

        let parsedTheme = null;
        if (userRow.theme) {
            try {
                parsedTheme = typeof userRow.theme === 'string' ? JSON.parse(userRow.theme) : userRow.theme;
            } catch {
                parsedTheme = null;
            }
        }
        const comp = parsedTheme?.companion || {};
        const petType = VALID_PET_SPECIES[comp.petType] ? comp.petType : 'cat';
        const speciesInfo = VALID_PET_SPECIES[petType];
        const rawName = typeof comp.petName === 'string'
            ? comp.petName.replace(/[<>"'`\\{}\n\r]/g, '').trim().slice(0, 20)
            : '';
        const petName = rawName || speciesInfo.defaultName;
        const enabled = comp.enabled !== false;

        const [historyRows] = await db.query(
            'SELECT movie_slug, movie_name, episode_name FROM history WHERE user_id = ? ORDER BY updated_at DESC LIMIT 5',
            [userId]
        );
        const [favRows] = await db.query(
            'SELECT movie_slug, movie_name FROM favorites WHERE user_id = ? ORDER BY id DESC LIMIT 5',
            [userId]
        );
        return {
            name: userRow.fullname || userRow.username,
            level: calculateLevel(userRow.exp || 0).level,
            companion: {
                enabled,
                petType,
                petName,
                speciesLabel: speciesInfo.speciesLabel,
            },
            recentWatched: historyRows.map((h) => `${h.movie_name || h.movie_slug}${h.episode_name ? ` (${h.episode_name})` : ''}`),
            favorites: favRows.map((f) => f.movie_name || f.movie_slug),
        };
    } catch {
        return null;
    }
}

exports.recommend = async (req, res) => {
    try {
        const moodKey = MOOD_MAP[req.body?.mood] ? req.body.mood : 'surprise';
        const moodInfo = MOOD_MAP[moodKey];
        const customMessage = String(req.body?.message || '').trim().slice(0, 200);
        const clientHour = req.body?.hour;

        const [userCtx, candidates] = await Promise.all([
            getUserContext(req.user?.id),
            fetchVsmovCandidates(moodInfo.path, customMessage),
        ]);

        if (userCtx && userCtx.companion && !userCtx.companion.enabled) {
            return res.status(403).json({ message: 'Bạn đang tắt tính năng thú cưng AI trong Hồ sơ.' });
        }

        const petName = userCtx?.companion?.petName || 'Bé Cam';
        const speciesLabel = userCtx?.companion?.speciesLabel || 'mèo mướp vàng';

        const timeHello = getTimeGreeting(clientHour);
        const namePart = userCtx?.name ? ` ${userCtx.name}` : '';

        if (candidates.length === 0) {
            return res.json({
                aiPowered: false,
                petName,
                greeting: `${timeHello}${namePart}! Mạng nguồn phim đang hơi chậm, ${petName} tìm lại sau vài giây nhé!`,
                petMood: 'curious_pause',
                picks: [],
            });
        }

        const candidateDigest = candidates.map((c) => ({
            slug: c.slug,
            name: c.name,
            year: c.year,
            episode: c.episode_current,
            categories: c.categories,
        }));

        const systemPrompt = [
            `Bạn là ${petName} — một chú ${speciesLabel} dễ thương đồng hành xem phim trên PhimVietHay.`,
            `Hãy xưng tên mình là "${petName}" (hoặc "bé"), giọng điệu thân thiện, tự nhiên, dí dỏm nhẹ nhàng bằng tiếng Việt.`,
            'CHỈ được chọn phim từ danh sách `candidates` được cung cấp (dùng đúng `slug`), tuyệt đối không bịa phim ngoài.',
            'Trả về JSON đúng cấu trúc: {"greeting":"string (1-2 câu ngắn)","petMood":"excited|idle_popcorn|greeting|scared|sleepy","picks":[{"slug":"string","reason":"string (1 câu ngắn <= 22 từ)"}]} với đúng 3 phim trong picks.',
        ].join(' ');

        const userPrompt = JSON.stringify({
            timeGreeting: timeHello,
            mood: moodInfo.label,
            userMessage: customMessage || null,
            userProfile: userCtx ? {
                name: userCtx.name,
                level: userCtx.level,
                recentWatched: userCtx.recentWatched,
                favorites: userCtx.favorites,
            } : null,
            candidates: candidateDigest,
        });

        const aiResult = await generateGeminiJson({
            systemPrompt,
            userPrompt,
            temperature: 0.75,
            maxOutputTokens: 420,
        });

        if (aiResult.ok && aiResult.data) {
            const bySlug = new Map(candidates.map((c) => [c.slug, c]));
            const picks = [];
            const used = new Set();

            if (Array.isArray(aiResult.data.picks)) {
                for (const p of aiResult.data.picks) {
                    const movie = bySlug.get(String(p?.slug || ''));
                    if (movie && !used.has(movie.slug)) {
                        used.add(movie.slug);
                        picks.push({
                            ...movie,
                            reason: String(p?.reason || 'Hợp gu tâm trạng lúc này lắm đó!').slice(0, 140),
                        });
                    }
                    if (picks.length >= 3) break;
                }
            }

            for (const c of candidates) {
                if (picks.length >= 3) break;
                if (!used.has(c.slug)) {
                    used.add(c.slug);
                    picks.push({ ...c, reason: 'Đang nổi bật trong mục bạn chọn!' });
                }
            }

            const petMood = VALID_PET_MOODS.has(aiResult.data.petMood)
                ? aiResult.data.petMood
                : moodInfo.petMood;

            return res.json({
                aiPowered: true,
                model: aiResult.model,
                petName,
                greeting: String(aiResult.data.greeting || `${timeHello}${namePart}!`),
                petMood,
                picks,
            });
        }

        const fallbackPicks = candidates.slice(0, 3).map((c) => ({
            ...c,
            reason: `Hợp tâm trạng "${moodInfo.label}" (${c.quality || 'HD'}${c.year ? ` • ${c.year}` : ''}).`,
        }));

        return res.json({
            aiPowered: false,
            petName,
            greeting: `${timeHello}${namePart}! ${petName} đã chọn sẵn 3 phim hợp gu "${moodInfo.label}" cho bạn đây:`,
            petMood: moodInfo.petMood,
            picks: fallbackPicks,
        });
    } catch (error) {
        console.error('❌ [AI] Recommend error:', error);
        return res.status(500).json({ message: 'Không thể tạo gợi ý lúc này.' });
    }
};

exports.companionChat = async (req, res) => {
    try {
        const allowedModes = new Set(['pause_react', 'recap', 'qa', 'ending_chat', 'greeting']);
        const mode = allowedModes.has(req.body?.mode) ? req.body.mode : 'qa';
        const movieName = String(req.body?.movieName || '').trim().slice(0, 120);
        const episodeName = String(req.body?.episodeName || '').trim().slice(0, 40);
        const currentTime = Math.max(0, Number(req.body?.currentTime) || 0);
        const categories = Array.isArray(req.body?.categories)
            ? req.body.categories.slice(0, 5).map((c) => String(c).slice(0, 30))
            : [];
        const overview = String(req.body?.overview || '').replace(/<[^>]+>/g, ' ').trim().slice(0, 800);
        const recentSubtitles = String(req.body?.recentSubtitles || '').trim().slice(0, 2400);
        const question = String(req.body?.question || '').trim().slice(0, 300);
        const isEmbed = Boolean(req.body?.isEmbed);

        const userCtx = await getUserContext(req.user?.id);
        if (userCtx && userCtx.companion && !userCtx.companion.enabled) {
            return res.status(403).json({ message: 'Bạn đang tắt tính năng thú cưng AI trong Hồ sơ.' });
        }

        const petName = userCtx?.companion?.petName || 'Bé Cam';
        const speciesLabel = userCtx?.companion?.speciesLabel || 'mèo mướp vàng';
        const timeStr = formatSeconds(currentTime);

        const systemPrompt = [
            `Bạn là ${petName} — một chú ${speciesLabel} dễ thương đồng hành xem phim trên PhimVietHay.`,
            `Xưng tên là "${petName}" (hoặc "bé"), nói tiếng Việt tự nhiên, ngắn gọn (2-3 câu), tinh tế như người bạn ngồi ăn bắp xem chung.`,
            'QUY TẮC CHỐNG SPOILER TUYỆT ĐỐI: Chỉ được bàn luận dựa trên mô tả mở đầu phim, tập hiện tại, thời điểm hiện tại và đoạn thoại phụ đề vừa xem (recentSubtitles). TUYỆT ĐỐI KHÔNG tiết lộ kết cục hoặc tình tiết ở tập sau / phút sau.',
            'Nếu recentSubtitles trống thì dựa vào thông tin phim và tình huống người dùng hỏi.',
            'Trả về JSON: {"reply":"string","petMood":"talking|excited|curious_pause|scared|sad|idle_popcorn","quickReplies":["tối đa 3 gợi ý ngắn <= 28 ký tự"]}.',
        ].join(' ');

        const userPrompt = JSON.stringify({
            mode,
            user: userCtx ? { name: userCtx.name, level: userCtx.level } : null,
            movie: { name: movieName, episode: episodeName, currentTime: timeStr, categories, overview },
            recentSubtitles: recentSubtitles || null,
            isEmbedSource: isEmbed,
            userQuestion: question || null,
        });

        const aiResult = await generateGeminiJson({
            systemPrompt,
            userPrompt,
            temperature: 0.7,
            maxOutputTokens: 380,
        });

        if (aiResult.ok && aiResult.data?.reply) {
            const petMood = VALID_PET_MOODS.has(aiResult.data.petMood)
                ? aiResult.data.petMood
                : (mode === 'pause_react' ? 'curious_pause' : 'talking');
            const quickReplies = Array.isArray(aiResult.data.quickReplies)
                ? aiResult.data.quickReplies.slice(0, 3).map((q) => String(q).slice(0, 40))
                : [];
            return res.json({
                aiPowered: true,
                model: aiResult.model,
                petName,
                reply: String(aiResult.data.reply),
                petMood,
                quickReplies,
            });
        }

        const namePrefix = userCtx?.name ? `${userCtx.name} ơi, ` : '';
        const fallbacks = {
            pause_react: `${namePrefix}đang dừng ở ${timeStr} (${movieName || 'phim này'}) ha? Cần ${petName} tóm tắt nhanh đoạn vừa qua hoặc gợi ý phim mới không?`,
            recap: recentSubtitles
                ? `Mấy câu thoại ngay trước ${timeStr} đang xoay quanh diễn biến vừa rồi trong ${episodeName || 'tập này'}. Cần hỏi rõ hơn cứ nhắn ${petName} nha!`
                : `Bạn đang xem ${movieName || 'phim'} (${episodeName || 'tập hiện tại'})${currentTime > 0 ? ` tới phút ${timeStr}` : ''}. Bấm hỏi bất cứ điều gì về phim này nhé!`,
            ending_chat: `Vừa hết ${episodeName || 'tập này'} rồi! Bạn thấy đoạn kết thế nào — muốn cày tiếp hay để ${petName} tìm phim cùng vibe?`,
            greeting: `${petName} ngồi đây xem ${movieName || 'phim'} chung với bạn nhé! Chỗ nào cần tóm tắt hay tìm phim hợp gu cứ bấm vào ${petName}.`,
            qa: `${petName} đang chú ý xem ${movieName || 'bộ phim này'} cùng bạn đây! Hiện kết nối AI hơi bận một chút, bạn thử hỏi lại sau vài giây nhé.`,
        };

        return res.json({
            aiPowered: false,
            petName,
            reply: fallbacks[mode] || fallbacks.qa,
            petMood: mode === 'pause_react' ? 'curious_pause' : 'talking',
            quickReplies: ['Tóm tắt đoạn vừa xem', 'Gợi ý phim giống gu này'],
        });
    } catch (error) {
        console.error('❌ [AI] Companion chat error:', error);
        return res.status(500).json({ message: 'Trợ lý AI đang bận, vui lòng thử lại sau.' });
    }
};
