const db = require('../config/database');

const SYNC_COOLDOWN_MS = 15 * 60 * 1000; // Tự động kiểm tra Tủ phim tối đa 15 phút/lần mỗi user
const lastSyncByUser = new Map();
const inFlightSyncByUser = new Map();
let tableReadyPromise = null;

function extractEpisodeNumber(epStr = '') {
    const str = String(epStr || '').trim();
    if (!str) return null;
    // Bắt số tập phổ biến: "Tập 1180", "Hoàn Tất (24/24)", "Ep 12", "12"
    const tapMatch = str.match(/(?:tập|tap|ep|episode)\s*(\d+)/i);
    if (tapMatch) return parseInt(tapMatch[1], 10);
    const ratioMatch = str.match(/(\d+)\s*\/\s*\d+/);
    if (ratioMatch) return parseInt(ratioMatch[1], 10);
    const numMatch = str.match(/^(\d+)$/);
    if (numMatch) return parseInt(numMatch[1], 10);
    return null;
}

function isCompleteLabel(epStr = '') {
    return /(hoàn\s*tất|full|end|hoàn\s*thành)/i.test(String(epStr || ''));
}

function isNewerEpisode(savedEp, liveEp) {
    const liveClean = String(liveEp || '').trim();
    if (!liveClean) return false;

    const savedClean = String(savedEp || '').trim();
    if (!savedClean || /^(chưa\s*rõ|n\/a|\?)$/i.test(savedClean)) {
        return true;
    }

    if (savedClean.toLowerCase() === liveClean.toLowerCase()) {
        return false;
    }

    const savedNum = extractEpisodeNumber(savedClean);
    const liveNum = extractEpisodeNumber(liveClean);

    if (savedNum !== null && liveNum !== null) {
        if (liveNum > savedNum) return true;
        if (liveNum === savedNum && isCompleteLabel(liveClean) && !isCompleteLabel(savedClean)) {
            return true;
        }
        return false;
    }

    // Nếu trước đó lưu tạm là "Full" hoặc thiếu số tập, nhưng API thực tế có "Tập X" hoặc "Hoàn Tất (X/Y)"
    if (/^full$/i.test(savedClean) && (/tập\s*\d+/i.test(liveClean) || /\(\d+\/\d+\)/.test(liveClean))) {
        return true;
    }

    if (isCompleteLabel(liveClean) && !isCompleteLabel(savedClean) && liveNum !== null) {
        return true;
    }

    return false;
}

async function fetchJsonTimeout(url, timeoutMs = 2500) {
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

async function fetchLiveMovieEpisode(slug) {
    const cleanSlug = String(slug || '').replace(/^player-/, '').trim();
    if (!cleanSlug) return null;

    const encoded = encodeURIComponent(cleanSlug);
    const vsmov = await fetchJsonTimeout(`https://vsmov.com/api/phim/${encoded}`);
    if (vsmov?.movie) {
        return {
            episodeCurrent: String(vsmov.movie.episode_current || '').trim(),
            name: vsmov.movie.name || null,
            thumb: vsmov.movie.thumb_url || vsmov.movie.poster_url || null,
        };
    }

    const nguonc = await fetchJsonTimeout(`https://phim.nguonc.com/api/film/${encoded}`);
    if (nguonc?.movie) {
        return {
            episodeCurrent: String(nguonc.movie.current_episode || '').trim(),
            name: nguonc.movie.name || null,
            thumb: nguonc.movie.thumb_url || nguonc.movie.poster_url || null,
        };
    }

    return null;
}

class Notification {
    static ensureTable() {
        if (!tableReadyPromise) {
            const sql = `
                CREATE TABLE IF NOT EXISTS notifications (
                    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                    user_id INT UNSIGNED NOT NULL,
                    actor_id INT UNSIGNED NULL,
                    type VARCHAR(50) NOT NULL DEFAULT 'system',
                    title VARCHAR(255) NOT NULL,
                    message TEXT NULL,
                    link VARCHAR(500) NULL,
                    dedupe_key VARCHAR(191) NULL,
                    meta TEXT NULL,
                    is_read TINYINT(1) NOT NULL DEFAULT 0,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (id),
                    INDEX idx_notif_user_created (user_id, created_at DESC),
                    INDEX idx_notif_user_read (user_id, is_read),
                    UNIQUE INDEX uniq_notif_dedupe (user_id, dedupe_key)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            `;
            tableReadyPromise = db.execute(sql).catch((err) => {
                tableReadyPromise = null;
                console.error('Notification.ensureTable error:', err.message);
            });
        }
        return tableReadyPromise;
    }

    static async create({
        userId,
        actorId = null,
        type = 'system',
        title,
        message = '',
        link = null,
        dedupeKey = null,
        meta = null,
    }) {
        if (!userId || !title) return null;
        try {
            await this.ensureTable();
            const safeDedupe = dedupeKey ? String(dedupeKey).slice(0, 191) : null;
            const safeMeta = meta ? JSON.stringify(meta) : null;
            const verb = safeDedupe ? 'INSERT IGNORE' : 'INSERT';
            const sql = `
                ${verb} INTO notifications (user_id, actor_id, type, title, message, link, dedupe_key, meta)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `;
            const [res] = await db.execute(sql, [
                userId,
                actorId || null,
                type,
                String(title).slice(0, 255),
                message || null,
                link ? String(link).slice(0, 500) : null,
                safeDedupe,
                safeMeta,
            ]);
            return res.insertId || null;
        } catch (err) {
            console.error('Notification.create error:', err.message);
            return null;
        }
    }

    static async broadcast({ actorId = null, type = 'system', title, message = '', link = null, meta = null }) {
        if (!title) return 0;
        await this.ensureTable();
        const safeMeta = meta ? JSON.stringify(meta) : null;
        const sql = `
            INSERT INTO notifications (user_id, actor_id, type, title, message, link, meta)
            SELECT id, ?, ?, ?, ?, ?, ?
            FROM users
            WHERE banned_until IS NULL OR banned_until < NOW()
        `;
        const [res] = await db.execute(sql, [
            actorId || null,
            type,
            String(title).slice(0, 255),
            message || null,
            link ? String(link).slice(0, 500) : null,
            safeMeta,
        ]);
        return Number(res.affectedRows || 0);
    }

    static async getSystemHistory(limit = 20) {
        await this.ensureTable();
        const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 20));
        const [rows] = await db.execute(
            `
            SELECT
                MIN(n.id) AS id,
                n.title,
                n.message,
                n.link,
                n.type,
                COUNT(*) AS recipient_count,
                MAX(n.created_at) AS created_at,
                MAX(u.username) AS sender_username,
                MAX(CASE WHEN n.user_id IS NOT NULL THEN target.username ELSE NULL END) AS single_target_username
            FROM notifications n
            LEFT JOIN users u ON u.id = n.actor_id
            LEFT JOIN users target ON target.id = n.user_id
            WHERE n.type = 'system'
            GROUP BY n.title, n.message, n.link, n.type, DATE_FORMAT(n.created_at, '%Y-%m-%d %H:%i:%s')
            ORDER BY created_at DESC
            LIMIT ${safeLimit}
            `
        );
        return rows;
    }

    static async getForUser(userId, { limit = 25, offset = 0 } = {}) {
        await this.ensureTable();
        const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 25));
        const safeOffset = Math.max(0, parseInt(offset, 10) || 0);

        const [rows] = await db.execute(
            `
            SELECT
                n.id, n.user_id, n.actor_id, n.type, n.title, n.message, n.link,
                n.meta, n.is_read, n.created_at,
                u.username AS actor_username,
                u.fullname AS actor_fullname,
                u.avatar AS actor_avatar,
                u.current_frame AS actor_frame,
                u.exp AS actor_exp
            FROM notifications n
            LEFT JOIN users u ON u.id = n.actor_id
            WHERE n.user_id = ?
            ORDER BY n.created_at DESC, n.id DESC
            LIMIT ${safeLimit} OFFSET ${safeOffset}
            `,
            [userId]
        );

        const [[countRow]] = await db.execute(
            'SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0',
            [userId]
        );

        const notifications = rows.map((r) => {
            let parsedMeta = null;
            if (r.meta) {
                try { parsedMeta = JSON.parse(r.meta); } catch { parsedMeta = null; }
            }
            return { ...r, meta: parsedMeta };
        });

        return {
            notifications,
            unreadCount: Number(countRow?.unreadCount || 0),
        };
    }

    static async markRead(userId, notificationId) {
        await this.ensureTable();
        await db.execute(
            'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
            [notificationId, userId]
        );
        const [[countRow]] = await db.execute(
            'SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0',
            [userId]
        );
        return Number(countRow?.unreadCount || 0);
    }

    static async markAllRead(userId) {
        await this.ensureTable();
        await db.execute(
            'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
            [userId]
        );
        return 0;
    }

    static async deleteOne(userId, notificationId) {
        await this.ensureTable();
        const [res] = await db.execute(
            'DELETE FROM notifications WHERE id = ? AND user_id = ?',
            [notificationId, userId]
        );
        const [[countRow]] = await db.execute(
            'SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0',
            [userId]
        );
        return {
            deleted: res.affectedRows > 0,
            unreadCount: Number(countRow?.unreadCount || 0),
        };
    }

    /**
     * Kiểm tra các phim trong Tủ phim (favorites + playlists) của user với API trực tiếp.
     * Nếu có tập mới hơn bản đã lưu -> cập nhật DB và bắn thông báo 'new_episode'.
     */
    static async syncFavoritesLatestEpisodes(userId, { force = false, maxMovies = 15 } = {}) {
        if (!userId) return { checked: 0, updatedCount: 0, updates: [] };

        if (!force) {
            const lastTs = lastSyncByUser.get(userId) || 0;
            if (Date.now() - lastTs < SYNC_COOLDOWN_MS) {
                return { checked: 0, updatedCount: 0, updates: [], skippedCooldown: true };
            }
        }

        if (inFlightSyncByUser.has(userId)) {
            return inFlightSyncByUser.get(userId);
        }

        const runSync = async () => {
            try {
                await this.ensureTable();
                lastSyncByUser.set(userId, Date.now());
                const safeMax = Math.max(1, Math.min(30, parseInt(maxMovies, 10) || 15));

                const [favRows] = await db.execute(
                    `SELECT movie_slug, movie_name, movie_thumb, episode_current
                     FROM favorites
                     WHERE user_id = ?
                     ORDER BY created_at DESC
                     LIMIT ${safeMax}`,
                    [userId]
                );

                // Bổ sung thêm các phim trong playlist riêng nếu còn chỗ
                const movieMap = new Map();
                favRows.forEach((f) => {
                    if (f.movie_slug && !movieMap.has(f.movie_slug)) {
                        movieMap.set(f.movie_slug, { ...f, source: 'favorites' });
                    }
                });

                if (movieMap.size < safeMax) {
                    try {
                        const [plRows] = await db.execute(
                            `SELECT pm.movie_slug, pm.movie_name, pm.movie_thumb, pm.episode_current
                             FROM playlist_movies pm
                             JOIN playlists p ON p.id = pm.playlist_id
                             WHERE p.user_id = ?
                             ORDER BY pm.added_at DESC
                             LIMIT ${safeMax}`,
                            [userId]
                        );
                        plRows.forEach((pm) => {
                            if (movieMap.size < safeMax && pm.movie_slug && !movieMap.has(pm.movie_slug)) {
                                movieMap.set(pm.movie_slug, { ...pm, source: 'playlist' });
                            }
                        });
                    } catch { /* Bỏ qua nếu không có bảng playlist */ }
                }

                const targets = Array.from(movieMap.values());
                if (targets.length === 0) {
                    return { checked: 0, updatedCount: 0, updates: [] };
                }

                const updates = [];
                const CONCURRENCY = 4;
                let idx = 0;

                const worker = async () => {
                    while (idx < targets.length) {
                        const item = targets[idx++];
                        const live = await fetchLiveMovieEpisode(item.movie_slug);
                        if (!live || !live.episodeCurrent) continue;

                        if (isNewerEpisode(item.episode_current, live.episodeCurrent)) {
                            const movieTitle = item.movie_name || live.name || item.movie_slug;
                            const movieThumb = item.movie_thumb || live.thumb || null;

                            // Cập nhật snapshot mới nhất vào favorites & playlist_movies của user
                            await db.execute(
                                'UPDATE favorites SET episode_current = ? WHERE user_id = ? AND movie_slug = ?',
                                [live.episodeCurrent, userId, item.movie_slug]
                            );
                            try {
                                await db.execute(
                                    `UPDATE playlist_movies pm
                                     JOIN playlists p ON p.id = pm.playlist_id
                                     SET pm.episode_current = ?
                                     WHERE p.user_id = ? AND pm.movie_slug = ?`,
                                    [live.episodeCurrent, userId, item.movie_slug]
                                );
                            } catch { /* ignore */ }

                            const dedupeEp = live.episodeCurrent.toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
                            const epDisplay = /^tập\s+/i.test(live.episodeCurrent)
                                ? live.episodeCurrent.replace(/^tập\s+/i, 'tập ')
                                : (/^\d+$/.test(live.episodeCurrent)
                                    ? `tập ${live.episodeCurrent}`
                                    : live.episodeCurrent);

                            const notifId = await this.create({
                                userId,
                                type: 'new_episode',
                                title: `Tập mới: ${movieTitle}`,
                                message: `Phim bạn theo dõi "${movieTitle}" vừa cập nhật ${epDisplay}. Bấm xem ngay!`,
                                link: `/phim/${item.movie_slug}`,
                                dedupeKey: `fav_ep:${item.movie_slug}:${dedupeEp}`,
                                meta: {
                                    movie_slug: item.movie_slug,
                                    movie_name: movieTitle,
                                    movie_thumb: movieThumb,
                                    episode_current: live.episodeCurrent,
                                    previous_episode: item.episode_current || null,
                                },
                            });

                            updates.push({
                                movie_slug: item.movie_slug,
                                movie_name: movieTitle,
                                previous_episode: item.episode_current || null,
                                episode_current: live.episodeCurrent,
                                notificationId: notifId,
                            });
                        }
                    }
                };

                await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));

                return {
                    checked: targets.length,
                    updatedCount: updates.length,
                    updates,
                };
            } catch (err) {
                console.error('syncFavoritesLatestEpisodes error:', err.message);
                return { checked: 0, updatedCount: 0, updates: [] };
            } finally {
                inFlightSyncByUser.delete(userId);
            }
        };

        const promise = runSync();
        inFlightSyncByUser.set(userId, promise);
        return promise;
    }
}

Notification.isNewerEpisode = isNewerEpisode;
module.exports = Notification;
