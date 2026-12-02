const db = require('../config/database');
const User = require('../models/User');
const Comment = require('../models/Comment');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const { awardExpAndNotify, calculateLevel } = require('../utils/levelUtils');
const { invalidateAuthCache } = require('../middlewares/authMiddleware');

function formatDateKey(d) {
    const dt = new Date(d);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

// Thống kê tổng quan + biểu đồ 7 ngày gần nhất
exports.getStats = async (req, res) => {
    try {
        const [[users], [comments], [favorites], [historyCount], [reviews], [movieViews]] = await Promise.all([
            db.query('SELECT COUNT(*) as count FROM users'),
            db.query('SELECT COUNT(*) as count FROM comments'),
            db.query('SELECT COUNT(*) as count FROM favorites'),
            db.query('SELECT COUNT(*) as count FROM history'),
            db.query('SELECT COUNT(*) as count FROM reviews').catch(() => [[{ count: 0 }]]),
            db.query('SELECT COUNT(*) as count FROM movie_views').catch(() => [[{ count: 0 }]]),
        ]);

        const [viewRows, userRows, reviewRows, commentRows] = await Promise.all([
            db.query(`SELECT DATE(viewed_at) AS d, COUNT(*) AS cnt FROM movie_views WHERE viewed_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(viewed_at)`).then(r => r[0]).catch(() => []),
            db.query(`SELECT DATE(created_at) AS d, COUNT(*) AS cnt FROM users WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)`).then(r => r[0]).catch(() => []),
            db.query(`SELECT DATE(created_at) AS d, COUNT(*) AS cnt FROM reviews WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)`).then(r => r[0]).catch(() => []),
            db.query(`SELECT DATE(created_at) AS d, COUNT(*) AS cnt FROM comments WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)`).then(r => r[0]).catch(() => []),
        ]);

        const toMap = (rows) => {
            const m = new Map();
            rows.forEach((r) => {
                if (r.d) m.set(formatDateKey(r.d), Number(r.cnt || 0));
            });
            return m;
        };

        const viewMap = toMap(viewRows);
        const userMap = toMap(userRows);
        const reviewMap = toMap(reviewRows);
        const commentMap = toMap(commentRows);

        const dailyTrend = [];
        for (let offset = 6; offset >= 0; offset--) {
            const d = new Date();
            d.setDate(d.getDate() - offset);
            const key = formatDateKey(d);
            const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
            dailyTrend.push({
                date: key,
                label,
                views: viewMap.get(key) || 0,
                users: userMap.get(key) || 0,
                reviews: reviewMap.get(key) || 0,
                comments: commentMap.get(key) || 0,
                community: (reviewMap.get(key) || 0) + (commentMap.get(key) || 0),
            });
        }

        const totalViews = Number(movieViews[0]?.count || 0);
        res.json({
            totalUsers: Number(users[0]?.count || 0),
            totalComments: Number(comments[0]?.count || 0),
            totalFavorites: Number(favorites[0]?.count || 0),
            totalReviews: Number(reviews[0]?.count || 0),
            totalViews,
            totalHistory: Number(historyCount[0]?.count || 0),
            dailyTrend,
        });
    } catch (error) {
        console.error('getStats error:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

// --- USER MANAGEMENT ---
exports.getAllUsers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || '';
        const offset = (page - 1) * limit;

        // Xây dựng câu truy vấn động
        let whereClause = '';
        let params = [];

        if (search) {
            whereClause = 'WHERE username LIKE ? OR email LIKE ?';
            params.push(`%${search}%`, `%${search}%`);
        }

        // 1. Đếm tổng số user (để tính số trang)
        const [countResult] = await db.query(
            `SELECT COUNT(*) as total FROM users ${whereClause}`,
            params
        );
        const totalItems = countResult[0].total;
        const totalPages = Math.ceil(totalItems / limit);

        // 2. Lấy dữ liệu phân trang
        // Thêm sắp xếp: Super Admin lên đầu, Admin kế tiếp, User cuối cùng. Mới nhất lên trên.
        params.push(limit, offset);
        const [users] = await db.query(`
            SELECT id, username, fullname, email, role, avatar, exp, current_frame, created_at, banned_until 
            FROM users 
            ${whereClause}
            ORDER BY 
                CASE role WHEN 'super_admin' THEN 1 WHEN 'admin' THEN 2 ELSE 3 END,
                created_at DESC
            LIMIT ? OFFSET ?
        `, params);

        res.json({
            data: users,
            pagination: {
                page,
                limit,
                totalItems,
                totalPages
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Lỗi lấy danh sách user' });
    }
};
// [QUAN TRỌNG] Xóa User với logic bảo vệ quyền lực
exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const requester = req.user; // Người đang thực hiện lệnh xóa

        // 1. Lấy thông tin người bị xóa
        const [targetUser] = await db.query('SELECT role FROM users WHERE id = ?', [id]);

        if (!targetUser || targetUser.length === 0) {
            return res.status(404).json({ message: 'Người dùng không tồn tại' });
        }

        const targetRole = targetUser[0].role;

        // 2. Kiểm tra quyền hạn
        // Quy tắc: Không ai được xóa Super Admin (kể cả Super Admin khác để tránh tai nạn)
        if (targetRole === 'super_admin') {
            return res.status(403).json({ message: 'Không thể xóa Super Admin!' });
        }

        // Quy tắc: Admin thường không được xóa Admin khác
        if (requester.role === 'admin' && targetRole === 'admin') {
            return res.status(403).json({ message: 'Bạn không đủ quyền để xóa Admin khác!' });
        }

        await User.delete(id);
        invalidateAuthCache(id);
        res.json({ message: 'Đã xóa người dùng' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Lỗi xóa user' });
    }
};

// [MỚI] Nâng/Hạ quyền (Chỉ dành cho Super Admin)
exports.updateUserRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { role } = req.body; // 'admin' hoặc 'user'
        const requester = req.user;

        // Chỉ Super Admin mới được gọi hàm này (Middleware đã chặn, check lại cho chắc)
        if (requester.role !== 'super_admin') {
            return res.status(403).json({ message: 'Chỉ Super Admin mới được phân quyền!' });
        }

        if (!['user', 'admin'].includes(role)) {
            return res.status(400).json({ message: 'Vai trò không hợp lệ (chỉ hỗ trợ user hoặc admin).' });
        }

        // Không được phép tự hạ quyền chính mình (tránh mất quyền quản trị)
        if (parseInt(id) === requester.id) {
            return res.status(400).json({ message: 'Không thể tự thay đổi quyền của chính mình!' });
        }

        // Cập nhật Database
        await db.query('UPDATE users SET role = ? WHERE id = ?', [role, id]);
        invalidateAuthCache(id);
        res.json({ message: `Đã cập nhật vai trò thành ${role.toUpperCase()}` });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Lỗi cập nhật quyền' });
    }
};

// --- COMMENT MANAGEMENT (Giữ nguyên) ---
exports.getAllComments = async (req, res) => {
    try {
        const comments = await Comment.getAll();
        res.json(comments);
    } catch (error) { res.status(500).json({ message: 'Lỗi lấy danh sách comment' }); }
};

exports.deleteComment = async (req, res) => {
    try {
        const { id } = req.params;
        await Comment.delete(id, null, 'admin');
        res.json({ message: 'Đã xóa bình luận' });
    } catch (error) { res.status(500).json({ message: 'Lỗi xóa comment' }); }
};
exports.banUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { days } = req.body; // days = 0 là Unban, > 0 là số ngày Ban
        const requester = req.user;

        // 1. Kiểm tra quyền (Không cho Ban Super Admin hoặc Admin khác nếu không phải Super Admin)
        const [target] = await db.query('SELECT role FROM users WHERE id = ?', [id]);
        if (!target || target.length === 0) return res.status(404).json({ message: 'User không tồn tại' });

        const targetRole = target[0].role;

        if (targetRole === 'super_admin') {
            return res.status(403).json({ message: 'Không thể cấm Super Admin!' });
        }
        if (requester.role !== 'super_admin' && targetRole === 'admin') {
            return res.status(403).json({ message: 'Bạn không đủ quyền cấm Admin khác!' });
        }

        // 2. Xử lý Logic
        let bannedUntil = null;
        let message = 'Đã mở khóa tài khoản (Unban)';

        if (days > 0) {
            // Tính thời gian tương lai: Hiện tại + số ngày
            const date = new Date();
            date.setDate(date.getDate() + parseInt(days));
            bannedUntil = date;
            message = `Đã cấm tài khoản trong ${days} ngày`;
        }

        // 3. Cập nhật Database
        await db.query('UPDATE users SET banned_until = ? WHERE id = ?', [bannedUntil, id]);
        invalidateAuthCache(id);

        res.json({ message });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Lỗi xử lý cấm user' });
    }
};

// --- THƯỞNG / ĐIỀU CHỈNH EXP CHO USER ---
exports.updateUserExp = async (req, res) => {
    try {
        const targetId = parseInt(req.params.id, 10);
        const delta = parseInt(req.body?.delta, 10);
        const reason = String(req.body?.reason || '').trim();

        if (!targetId || Number.isNaN(delta) || delta === 0 || Math.abs(delta) > 5000) {
            return res.status(400).json({ message: 'Giá trị EXP không hợp lệ (từ -5000 đến +5000, khác 0).' });
        }

        const [[target]] = await db.execute('SELECT id, username, exp FROM users WHERE id = ?', [targetId]);
        if (!target) {
            return res.status(404).json({ message: 'Người dùng không tồn tại' });
        }

        let newExp = Number(target.exp || 0);
        if (delta > 0) {
            const resExp = await awardExpAndNotify(targetId, delta, Notification);
            newExp = resExp ? resExp.newExp : newExp + delta;
            await Notification.create({
                userId: targetId,
                actorId: req.user.id,
                type: 'system',
                title: `Bạn nhận được +${delta} EXP!`,
                message: reason
                    ? `Quản trị viên đã thưởng +${delta} EXP cho bạn: "${reason}".`
                    : `Quản trị viên đã thưởng +${delta} EXP vì đóng góp tích cực của bạn.`,
                link: '/ho-so',
                meta: { delta, exp: newExp },
            });
        } else {
            newExp = Math.max(0, newExp + delta);
            await db.execute('UPDATE users SET exp = ? WHERE id = ?', [newExp, targetId]);
        }

        const lvl = calculateLevel(newExp);
        res.json({
            message: `Đã cập nhật EXP cho ${target.username}: ${newExp} EXP (Cấp ${lvl.level})`,
            user: { id: targetId, username: target.username, exp: newExp, level: lvl.level },
        });
    } catch (error) {
        console.error('updateUserExp error:', error);
        res.status(500).json({ message: 'Lỗi cập nhật EXP' });
    }
};

// --- QUẢN LÝ BÀI VIẾT DIỄN ĐÀN ---
exports.getAdminReviews = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));
        const offset = (page - 1) * limit;
        const search = String(req.query.search || '').trim();
        const spoilOnly = req.query.spoilOnly === '1' || req.query.spoilOnly === 'true';

        const conditions = [];
        const params = [];
        if (search) {
            conditions.push('(r.movie_name LIKE ? OR r.content LIKE ? OR u.username LIKE ? OR u.fullname LIKE ?)');
            const like = `%${search}%`;
            params.push(like, like, like, like);
        }
        if (spoilOnly) {
            conditions.push('r.is_spoil = 1');
        }
        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const [rows] = await db.query(
            `
            SELECT
                r.*,
                u.username, u.fullname, u.avatar, u.role,
                (SELECT COUNT(*) FROM comments c WHERE c.movie_slug = CONCAT('forum-review-', r.id)) AS comments_count
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            ${whereClause}
            ORDER BY r.created_at DESC
            LIMIT ? OFFSET ?
            `,
            [...params, limit, offset]
        );

        const [[countRow]] = await db.execute(
            `SELECT COUNT(*) AS total FROM reviews r JOIN users u ON u.id = r.user_id ${whereClause}`,
            params
        );
        const totalItems = Number(countRow?.total || 0);

        res.json({
            data: rows,
            pagination: {
                page,
                limit,
                totalItems,
                totalPages: Math.ceil(totalItems / limit) || 1,
            },
        });
    } catch (error) {
        console.error('getAdminReviews error:', error);
        res.status(500).json({ message: 'Lỗi tải danh sách bài viết Diễn đàn' });
    }
};

exports.toggleReviewSpoiler = async (req, res) => {
    try {
        const reviewId = parseInt(req.params.id, 10);
        if (!reviewId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const [[row]] = await db.execute('SELECT id, is_spoil FROM reviews WHERE id = ?', [reviewId]);
        if (!row) return res.status(404).json({ message: 'Không tìm thấy bài viết' });

        const nextSpoil = row.is_spoil ? 0 : 1;
        await db.execute('UPDATE reviews SET is_spoil = ? WHERE id = ?', [nextSpoil, reviewId]);
        res.json({ id: reviewId, is_spoil: nextSpoil });
    } catch (error) {
        console.error('toggleReviewSpoiler error:', error);
        res.status(500).json({ message: 'Lỗi cập nhật trạng thái Spoiler' });
    }
};

exports.deleteAdminReview = async (req, res) => {
    try {
        const reviewId = parseInt(req.params.id, 10);
        if (!reviewId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const success = await Review.delete(reviewId, req.user.id, req.user.role);
        if (!success) return res.status(404).json({ message: 'Không tìm thấy bài viết' });

        res.json({ message: 'Đã xóa bài viết Diễn đàn' });
    } catch (error) {
        console.error('deleteAdminReview error:', error);
        res.status(500).json({ message: 'Lỗi xóa bài viết Diễn đàn' });
    }
};

// --- GỬI THÔNG BÁO HỆ THỐNG (1 USER HOẶC BROADCAST TOÀN SITE) ---
exports.sendSystemNotification = async (req, res) => {
    try {
        const { target = 'all', userId, identifier, title, message = '', link = null } = req.body || {};
        const cleanTitle = String(title || '').trim();
        const cleanMessage = String(message || '').trim();
        const cleanLink = link && String(link).trim() ? String(link).trim() : null;

        if (!cleanTitle || cleanTitle.length > 200) {
            return res.status(400).json({ message: 'Tiêu đề thông báo không hợp lệ (1–200 ký tự).' });
        }
        if (cleanLink && !cleanLink.startsWith('/')) {
            return res.status(400).json({ message: 'Đường dẫn đích phải bắt đầu bằng / (vd: /dien-dan).' });
        }

        if (target === 'user') {
            let targetRow = null;
            if (userId && /^\d+$/.test(String(userId))) {
                const [[r]] = await db.execute('SELECT id, username FROM users WHERE id = ?', [Number(userId)]);
                targetRow = r || null;
            } else if (identifier && String(identifier).trim()) {
                const val = String(identifier).trim();
                const [[r]] = await db.execute('SELECT id, username FROM users WHERE username = ? OR email = ?', [val, val]);
                targetRow = r || null;
            }
            if (!targetRow) {
                return res.status(404).json({ message: 'Không tìm thấy người nhận phù hợp.' });
            }

            await Notification.create({
                userId: targetRow.id,
                actorId: req.user.id,
                type: 'system',
                title: cleanTitle,
                message: cleanMessage,
                link: cleanLink,
                meta: { target: 'user', target_username: targetRow.username },
            });
            return res.json({ message: `Đã gửi thông báo tới ${targetRow.username}!`, sentCount: 1 });
        }

        const sentCount = await Notification.broadcast({
            actorId: req.user.id,
            type: 'system',
            title: cleanTitle,
            message: cleanMessage,
            link: cleanLink,
            meta: { target: 'all' },
        });

        res.json({ message: `Đã gửi thông báo tới ${sentCount} thành viên!`, sentCount });
    } catch (error) {
        console.error('sendSystemNotification error:', error);
        res.status(500).json({ message: 'Lỗi gửi thông báo hệ thống' });
    }
};

exports.getSystemNotificationsHistory = async (req, res) => {
    try {
        const list = await Notification.getSystemHistory(20);
        res.json(list);
    } catch (error) {
        console.error('getSystemNotificationsHistory error:', error);
        res.status(500).json({ message: 'Lỗi tải lịch sử thông báo' });
    }
};