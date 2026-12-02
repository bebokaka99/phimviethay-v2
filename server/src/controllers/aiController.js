const db = require('../config/database');
const { generateGeminiJson } = require('../utils/aiClient');
const { calculateLevel } = require('../utils/levelUtils');

const MOOD_MAP = {
    happy: { label: 'Muốn cười sảng khoái', path: '/the-loai/hai', petMood: 'excited' },
    action: { label: 'Hành động / Kịch tính', path: '/the-loai/hanh-dong', petMood: 'excited' },
    chill: { label: 'Nhẹ nhàng / Chữa lành', path: '/the-loai/lang-man', petMood: 'idle_popcorn' },
    thriller: { label: 'Kinh dị / Bí ẩn', path: '/the-loai/kinh-di', petMood: 'scared' },
    night: { label: 'Cày phim bộ xuyên đêm', path: '/danh-sach/phim-bo', petMood: 'sleepy' },
    anime: { label: 'Hoạt hình / Anime', path: '/the-loai/hoat-hinh', petMood: 'excited' },
    surprise: { label: 'Ngẫu nhiên đổi gió', path: '/danh-sach/phim-moi', petMood: 'greeting' },
};

// Ánh xạ từ khóa tự nhiên tiếng Việt -> endpoint thực tế của vsmov.com
const KEYWORD_GENRE_RULES = [
    { re: /\b(anime|hoạt hình|hoat hinh|cartoon|donghua)\b/i, path: '/the-loai/hoat-hinh', tag: 'Hoạt Hình / Anime', primary: true },
    { re: /\b(tình cảm|tinh cam|lãng mạn|lang man|ngôn tình|ngon tinh|yêu|tình yêu|chill|chữa lành|chua lanh|nhẹ nhàng|nhe nhang|romance|slice of life)\b/i, path: '/the-loai/lang-man', tag: 'Tình Cảm / Lãng Mạn' },
    { re: /\b(thanh xuân|thanh xuan|học đường|hoc duong|tuổi trẻ|tuoi tre)\b/i, path: '/the-loai/thanh-xuan', tag: 'Thanh Xuân' },
    { re: /\b(hài|hai|cười|cuoi|vui|lầy|lay|comedy)\b/i, path: '/the-loai/hai', tag: 'Hài Hước' },
    { re: /\b(hành động|hanh dong|đánh nhau|danh nhau|bắn súng|ban sung|action|võ thuật)\b/i, path: '/the-loai/hanh-dong', tag: 'Hành Động' },
    { re: /\b(kinh dị|kinh di|ma |rùng rợn|rung ron|ám ảnh|am anh|horror)\b/i, path: '/the-loai/kinh-di', tag: 'Kinh Dị' },
    { re: /\b(giật gân|giat gan|trinh thám|bí ẩn|bi an|hình sự|hinh su|thriller)\b/i, path: '/the-loai/bi-an', tag: 'Bí Ẩn / Giật Gân' },
    { re: /\b(tâm lý|tam ly|drama|ngược|khóc|khoc|buồn|buon)\b/i, path: '/the-loai/drama', tag: 'Tâm Lý / Drama' },
    { re: /\b(cổ trang|co trang|kiếm hiệp|kiem hiep|tiên hiệp|tien hiep|xuyên không)\b/i, path: '/the-loai/co-trang', tag: 'Cổ Trang' },
    { re: /\b(viễn tưởng|vien tuong|khoa học|sci-fi|siêu anh hùng|phép thuật|fantasy)\b/i, path: '/the-loai/khoa-hoc-vien-tuong', tag: 'Khoa Học Viễn Tưởng' },
    { re: /\b(gia đình|gia dinh|ấm áp|am ap)\b/i, path: '/the-loai/gia-dinh', tag: 'Gia Đình' },
    { re: /\b(hàn quốc|han quoc|hàn|k-drama|kdrama)\b/i, path: '/quoc-gia/han-quoc', tag: 'Hàn Quốc' },
    { re: /\b(nhật bản|nhat ban|nhật|j-drama)\b/i, path: '/quoc-gia/nhat-ban', tag: 'Nhật Bản' },
    { re: /\b(trung quốc|trung quoc|trung|hoa ngữ|c-drama)\b/i, path: '/quoc-gia/trung-quoc', tag: 'Trung Quốc' },
    { re: /\b(âu mỹ|au my|mỹ|hollywood)\b/i, path: '/quoc-gia/au-my', tag: 'Âu Mỹ' },
    { re: /\b(phim lẻ|phim le|chiếu rạp|chieu rap)\b/i, path: '/danh-sach/phim-le', tag: 'Phim Lẻ' },
    { re: /\b(phim bộ|phim bo|cày đêm|cay dem|series)\b/i, path: '/danh-sach/phim-bo', tag: 'Phim Bộ' },
];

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
    if (h >= 22 || h < 5) return 'Khuya rồi đó sen ơi';
    if (h < 11) return 'Chào buổi sáng sen nha';
    if (h < 14) return 'Nghỉ trưa thư giãn nhé sen';
    if (h < 18) return 'Chào buổi chiều sen yêu';
    return 'Tối nay xem gì nào sen ơi';
}

function normalizeImageUrl(thumb, cdnBase) {
    if (!thumb) return '';
    if (/^https?:\/\//i.test(thumb)) return thumb;
    const base = (cdnBase || 'https://img.vsmov.com/uploads/movies/').replace(/\/+$/, '');
    return `${base}/${String(thumb).replace(/^\/+/, '')}`;
}

function inferPathsFromMessage(message) {
    if (!message) return [];
    const matched = [];
    const seen = new Set();
    for (const rule of KEYWORD_GENRE_RULES) {
        if (rule.re.test(message) && !seen.has(rule.path)) {
            seen.add(rule.path);
            matched.push({ path: rule.path, tag: rule.tag, primary: Boolean(rule.primary) });
        }
    }
    // Đặt thể loại chính (như anime/hoạt hình) lên đầu nếu có
    matched.sort((a, b) => Number(b.primary) - Number(a.primary));
    return matched;
}

async function fetchVsmovList(url) {
    const now = Date.now();
    const cached = catalogCache.get(url);
    if (cached && now - cached.ts < CATALOG_TTL_MS) {
        return cached.items;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
        const r = await fetch(url, { signal: controller.signal });
        if (!r.ok) return [];
        const json = await r.json();
        const rawItems = json?.items || json?.data?.items || [];
        const cdnBase = json?.data?.APP_DOMAIN_CDN_IMAGE || 'https://img.vsmov.com';
        const mapped = rawItems
            .filter((m) => m?.slug && m?.name)
            .map((m) => ({
                slug: String(m.slug),
                name: String(m.name),
                origin_name: m.origin_name ? String(m.origin_name) : '',
                thumb_url: normalizeImageUrl(m.thumb_url || m.poster_url, cdnBase),
                year: m.year || '',
                quality: m.quality || 'HD',
                episode_current: m.episode_current || '',
                categories: Array.isArray(m.category) ? m.category.map((c) => c.name).slice(0, 4) : [],
            }));
        if (mapped.length > 0) {
            catalogCache.set(url, { ts: now, items: mapped });
        }
        return mapped;
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

async function fetchVsmovCandidates(moodPath, customQuery = '') {
    const cleanQuery = String(customQuery || '').trim().slice(0, 120);
    const inferred = inferPathsFromMessage(cleanQuery);

    // 1. Nếu câu chat khớp 2+ thể loại/tiêu chí (vd: "anime tình cảm chill chill") -> giao các tập kết quả!
    if (inferred.length >= 2) {
        const lists = await Promise.all(
            inferred.slice(0, 3).map(async (item) => ({
                tag: item.tag,
                items: await fetchVsmovList(`https://vsmov.com/api${item.path}?page=1&limit=48`),
            }))
        );

        const primaryList = lists[0];
        const secondarySets = lists.slice(1).map((l) => ({
            tag: l.tag,
            slugs: new Set(l.items.map((m) => m.slug)),
        }));

        if (primaryList.items.length > 0) {
            const scored = primaryList.items.map((m, idx) => {
                const matchedTags = [primaryList.tag];
                for (const sec of secondarySets) {
                    if (sec.slugs.has(m.slug)) matchedTags.push(sec.tag);
                }
                return {
                    ...m,
                    matchedTags,
                    _score: matchedTags.length * 1000 - idx,
                };
            });
            scored.sort((a, b) => b._score - a._score);
            return scored.slice(0, 14).map(({ _score, ...rest }) => rest);
        }
    }

    // 2. Nếu câu chat khớp đúng 1 thể loại / quốc gia (vd: "anime", "kinh dị", "hàn quốc")
    if (inferred.length === 1) {
        const items = await fetchVsmovList(`https://vsmov.com/api${inferred[0].path}?page=1&limit=24`);
        if (items.length > 0) {
            return items.slice(0, 12).map((m) => ({ ...m, matchedTags: [inferred[0].tag] }));
        }
    }

    // 3. Nếu user gõ tên phim cụ thể (không chứa từ khóa thể loại) -> thử tìm kiếm sau khi bỏ từ đệm
    if (cleanQuery) {
        const strippedTitle = cleanQuery
            .replace(/\b(đang muốn xem|muốn xem|cho mình|gợi ý|tìm phim|phim nào|kiểu|dạng|như|của|với|nhé|nha|ơi)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (strippedTitle.length >= 2) {
            const searchItems = await fetchVsmovList(
                `https://vsmov.com/api/tim-kiem?keyword=${encodeURIComponent(strippedTitle)}`
            );
            if (searchItems.length > 0) {
                return searchItems.slice(0, 12);
            }
        }
    }

    // 4. Theo mood chip đã chọn -> fallback cuối mới tới phim mới cập nhật
    const moodItems = await fetchVsmovList(`https://vsmov.com/api${moodPath}?page=1&limit=24`);
    if (moodItems.length > 0) {
        return moodItems.slice(0, 12);
    }

    const latestItems = await fetchVsmovList('https://vsmov.com/api/danh-sach/phim-moi?page=1');
    return latestItems.slice(0, 12);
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
        const namePart = userCtx?.name ? ` (${userCtx.name})` : '';

        if (candidates.length === 0) {
            return res.json({
                aiPowered: false,
                petName,
                greeting: `${timeHello}${namePart}! Mạng nguồn phim đang hơi chậm, ${petName} tìm lại cho sen sau vài giây nhé!`,
                petMood: 'curious_pause',
                picks: [],
            });
        }

        const candidateDigest = candidates.map((c) => ({
            slug: c.slug,
            name: c.name,
            year: c.year,
            episode: c.episode_current,
            categories: c.matchedTags?.length ? c.matchedTags : c.categories,
        }));

        const systemPrompt = [
            `Bạn là ${petName} — một chú ${speciesLabel} dễ thương đồng hành xem phim trên PhimVietHay.`,
            `LUÔN xưng tên mình là "${petName}" (hoặc "bé") và gọi người dùng thân mật là "sen" (KHÔNG gọi là "bạn"), giọng điệu gần gũi, lém lỉnh, đáng yêu bằng tiếng Việt.`,
            'CHỈ được chọn phim từ danh sách `candidates` được cung cấp (dùng đúng `slug`), tuyệt đối không bịa phim ngoài.',
            'Trả về JSON đúng cấu trúc: {"greeting":"string (1-2 câu ngắn)","petMood":"excited|idle_popcorn|greeting|scared|sleepy","picks":[{"slug":"string","reason":"string (1 câu ngắn <= 22 từ)"}]} với đúng 3 phim trong picks.',
        ].join(' ');

        const userPrompt = JSON.stringify({
            timeGreeting: timeHello,
            mood: customMessage ? `Theo yêu cầu riêng: ${customMessage}` : moodInfo.label,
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
            greeting: `${timeHello}! ${petName} chọn sẵn 3 phim hợp gu "${moodInfo.label}" cho sen đây:`,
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
            `LUÔN xưng là "${petName}" (hoặc "bé") và gọi người dùng là "sen" (KHÔNG gọi "bạn"), nói tiếng Việt tự nhiên, ngắn gọn (2-3 câu), tinh tế như thú cưng ngồi ăn bắp xem chung với chủ.`,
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

        const fallbacks = {
            pause_react: `Sen ơi, đang dừng ở ${timeStr} (${movieName || 'phim này'}) ha? Cần ${petName} tóm tắt nhanh đoạn vừa qua không nè?`,
            recap: recentSubtitles
                ? `Mấy câu thoại ngay trước ${timeStr} đang xoay quanh diễn biến vừa rồi trong ${episodeName || 'tập này'} đó sen. Muốn hỏi rõ hơn cứ nhắn ${petName} nha!`
                : `Sen đang xem ${movieName || 'phim'} (${episodeName || 'tập hiện tại'})${currentTime > 0 ? ` tới phút ${timeStr}` : ''}. Bấm hỏi bất cứ điều gì về phim này nhé!`,
            ending_chat: `Vừa hết ${episodeName || 'tập này'} rồi sen ơi! Đoạn kết cuốn quá nhỉ — cày tiếp hay để ${petName} tìm phim mới nè?`,
            greeting: `${petName} ngồi đây xem ${movieName || 'phim'} chung với sen nhé! Cần tóm tắt hay tìm phim hợp gu cứ bấm vào ${petName}.`,
            qa: `${petName} đang chú ý xem ${movieName || 'bộ phim này'} cùng sen đây! Mạng AI hơi bận xíu, sen hỏi lại sau vài giây nhé.`,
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
