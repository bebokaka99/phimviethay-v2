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
                title VARCHAR(255) NOT NULL,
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
    static async create(userId, { movie_slug, movie_name, movie_thumb, rating, title, content, is_spoil = 0 }) {
        const ratingVal = Math.max(1, Math.min(10, parseInt(rating, 10) || 10));
        const spoilVal = is_spoil ? 1 : 0;

        const sql = `
            INSERT INTO reviews (user_id, movie_slug, movie_name, movie_thumb, rating, title, content, is_spoil)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [result] = await db.execute(sql, [
            userId,
            movie_slug.trim(),
            movie_name.trim(),
            movie_thumb ? movie_thumb.trim() : null,
            ratingVal,
            title.trim(),
            content.trim(),
            spoilVal
        ]);

        // Cộng 5 EXP cho người viết đánh giá (tự động, ngầm)
        try {
            await db.execute('UPDATE users SET exp = exp + 5 WHERE id = ?', [userId]);
        } catch { /* Bỏ qua lỗi cộng exp */ }

        return result.insertId;
    }

    static async getAll({ sort = 'latest', movie_slug = null, page = 1, limit = 15, currentUserId = 0 }) {
        const safeLimit = Math.max(1, Math.min(50, parseInt(limit, 10) || 15));
        const safePage = Math.max(1, parseInt(page, 10) || 1);
        const offset = (safePage - 1) * safeLimit;

        let whereClause = '';
        const params = [currentUserId];

        if (movie_slug && movie_slug.trim()) {
            whereClause = 'WHERE r.movie_slug = ?';
            params.push(movie_slug.trim());
        }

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
                (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) > 0 AS is_liked
            FROM reviews r
            JOIN users u ON r.user_id = u.id
            ${whereClause}
            ${orderBy}
            LIMIT ? OFFSET ?
        `;

        params.push(safeLimit, offset);
        const [rows] = await db.execute(sql, params);

        // Đếm tổng số bài review
        let countSql = 'SELECT COUNT(*) as total FROM reviews r';
        const countParams = [];
        if (movie_slug && movie_slug.trim()) {
            countSql += ' WHERE r.movie_slug = ?';
            countParams.push(movie_slug.trim());
        }
        const [countRows] = await db.execute(countSql, countParams);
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
        const [result] = await db.execute('DELETE FROM reviews WHERE id = ?', [reviewId]);
        return result.affectedRows > 0;
    }
}

module.exports = Review;
