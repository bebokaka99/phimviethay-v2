const db = require('../config/database');

const initReviewTables = async () => {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS reviews (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                user_id INT UNSIGNED NOT NULL,
                movie_slug VARCHAR(255) NOT NULL,
                movie_name VARCHAR(255) NOT NULL,
                movie_thumb VARCHAR(500) NULL,
                rating TINYINT UNSIGNED NOT NULL DEFAULT 10,
                feeling VARCHAR(100) NULL DEFAULT NULL,
                title VARCHAR(255) NULL DEFAULT '',
                content TEXT NOT NULL,
                is_spoil TINYINT(1) NOT NULL DEFAULT 0,
                likes_count INT UNSIGNED NOT NULL DEFAULT 0,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                INDEX idx_reviews_movie (movie_slug),
                INDEX idx_reviews_user (user_id),
                INDEX idx_reviews_created (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);

        // Đảm bảo bảng cũ được nâng cấp thêm cột feeling và cho phép title rỗng
        try {
            const [cols] = await db.execute("SHOW COLUMNS FROM reviews LIKE 'feeling'");
            if (cols.length === 0) {
                await db.execute("ALTER TABLE reviews ADD COLUMN feeling VARCHAR(100) NULL DEFAULT NULL AFTER rating");
            }
        } catch { /* Bỏ qua nếu không thể alter */ }

        try {
            await db.execute("ALTER TABLE reviews MODIFY COLUMN title VARCHAR(255) NULL DEFAULT ''");
        } catch { /* Bỏ qua nếu đã nullable */ }

        await db.execute(`
            CREATE TABLE IF NOT EXISTS review_likes (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                review_id INT UNSIGNED NOT NULL,
                user_id INT UNSIGNED NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uk_review_user (review_id, user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
    } catch (err) {
        console.error('Error creating review tables:', err.message);
    }
};

initReviewTables();

class Review {
    static async create(userId, { movie_slug, movie_name, movie_thumb, rating, feeling = null, title = '', content, is_spoil = 0 }) {
        const ratingVal = Math.max(1, Math.min(10, parseInt(rating, 10) || 10));
        const spoilVal = is_spoil ? 1 : 0;
        const feelingVal = typeof feeling === 'string' && feeling.trim() ? feeling.trim().slice(0, 100) : null;
        const titleVal = typeof title === 'string' ? title.trim().slice(0, 255) : '';

        const sql = `
            INSERT INTO reviews (user_id, movie_slug, movie_name, movie_thumb, rating, feeling, title, content, is_spoil)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [result] = await db.execute(sql, [
            userId,
            movie_slug.trim(),
            movie_name.trim(),
            movie_thumb ? movie_thumb.trim() : null,
            ratingVal,
            feelingVal,
            titleVal,
            content.trim(),
            spoilVal
        ]);

        // Cộng 5 EXP cho người viết đánh giá (tự động, ngầm)
        // Tự động cộng +5 EXP cho tác giả và kiểm tra thông báo lên cấp / khung mới
        try {
            const Notification = require('./Notification');
            const { awardExpAndNotify } = require('../utils/levelUtils');
            await awardExpAndNotify(userId, 5, Notification);
        } catch { /* Bỏ qua lỗi cộng exp */ }

        return result.insertId;
    }

    static async getAll({ sort = 'latest', movie_slug = null, user_id = null, page = 1, limit = 15, currentUserId = 0 }) {
        const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 15));
        const safePage = Math.max(1, parseInt(page, 10) || 1);
        const offset = (safePage - 1) * safeLimit;

        const conditions = [];
        const filterParams = [];

        if (movie_slug && movie_slug.trim()) {
            conditions.push('r.movie_slug = ?');
            filterParams.push(movie_slug.trim());
        }

        if (user_id) {
            conditions.push('r.user_id = ?');
            filterParams.push(parseInt(user_id, 10));
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        let orderBy = 'ORDER BY r.created_at DESC';
        if (sort === 'top_rated') {
            orderBy = 'ORDER BY r.rating DESC, r.likes_count DESC, r.created_at DESC';
        } else if (sort === 'most_liked') {
            orderBy = 'ORDER BY r.likes_count DESC, r.rating DESC, r.created_at DESC';
        }

        const sql = `
            SELECT 
                r.*,
                u.fullname, u.username, u.avatar, u.role, u.exp, u.current_frame,
                (SELECT COUNT(*) FROM history h WHERE h.user_id = r.user_id AND h.movie_slug = r.movie_slug) > 0 AS is_verified_watcher,
                (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) > 0 AS is_liked,
                (SELECT COUNT(*) FROM comments c WHERE c.movie_slug = CONCAT('forum-review-', r.id)) AS comments_count
            FROM reviews r
            JOIN users u ON r.user_id = u.id
            ${whereClause}
            ${orderBy}
            LIMIT ${safeLimit} OFFSET ${offset}
        `;

        const [rows] = await db.execute(sql, [currentUserId, ...filterParams]);

        // Đếm tổng số bài review theo filter
        const countSql = `SELECT COUNT(*) as total FROM reviews r ${whereClause}`;
        const [countRows] = await db.execute(countSql, filterParams);
        const total = countRows[0]?.total || 0;

        return {
            reviews: rows,
            pagination: {
                total,
                page: safePage,
                limit: safeLimit,
                totalPages: Math.ceil(total / safeLimit) || 1
            }
        };
    }

    static async getHighlights() {
        const [topUsers] = await db.execute(`
            SELECT 
                u.id, u.username, u.fullname, u.avatar, u.role, u.exp, u.current_frame,
                (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS review_count
            FROM users u
            WHERE (u.banned_until IS NULL OR u.banned_until < NOW())
            ORDER BY u.exp DESC, review_count DESC
            LIMIT 5
        `);

        const [hotMovies] = await db.execute(`
            SELECT 
                r.movie_slug,
                MAX(r.movie_name) AS movie_name,
                MAX(r.movie_thumb) AS movie_thumb,
                COUNT(*) AS review_count,
                ROUND(AVG(r.rating), 1) AS avg_rating
            FROM reviews r
            GROUP BY r.movie_slug
            ORDER BY review_count DESC, avg_rating DESC
            LIMIT 5
        `);

        return { topUsers, hotMovies };
    }

    static async toggleLike(userId, reviewId) {
        const [check] = await db.execute('SELECT id FROM review_likes WHERE user_id = ? AND review_id = ?', [userId, reviewId]);
        if (check.length > 0) {
            await db.execute('DELETE FROM review_likes WHERE user_id = ? AND review_id = ?', [userId, reviewId]);
            await db.execute('UPDATE reviews SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = ?', [reviewId]);
            return { liked: false };
        } else {
            await db.execute('INSERT INTO review_likes (user_id, review_id) VALUES (?, ?)', [userId, reviewId]);
            await db.execute('UPDATE reviews SET likes_count = likes_count + 1 WHERE id = ?', [reviewId]);
            return { liked: true };
        }
    }

    static async delete(reviewId, userId, userRole) {
        const [rows] = await db.execute('SELECT id, user_id FROM reviews WHERE id = ?', [reviewId]);
        if (rows.length === 0) return false;

        const review = rows[0];
        if (userRole !== 'super_admin' && userRole !== 'admin' && review.user_id !== userId) {
            return false;
        }

        await db.execute('DELETE FROM review_likes WHERE review_id = ?', [reviewId]);
        try {
            await db.execute('DELETE FROM comments WHERE movie_slug = ?', [`forum-review-${reviewId}`]);
        } catch { /* Bỏ qua nếu không có comment */ }
        const [result] = await db.execute('DELETE FROM reviews WHERE id = ?', [reviewId]);
        return result.affectedRows > 0;
    }

    static async getMovieRatingStats(movieSlug) {
        if (!movieSlug) return { movie_slug: '', reviewCount: 0, avgRating: null };
        const cleanSlug = String(movieSlug).trim();
        const [[row]] = await db.execute(
            'SELECT COUNT(*) AS reviewCount, ROUND(AVG(rating), 1) AS avgRating FROM reviews WHERE movie_slug = ?',
            [cleanSlug]
        );
        const count = Number(row?.reviewCount || 0);
        return {
            movie_slug: cleanSlug,
            reviewCount: count,
            avgRating: count > 0 && row?.avgRating !== null ? Number(row.avgRating) : null,
        };
    }
}

module.exports = Review;
