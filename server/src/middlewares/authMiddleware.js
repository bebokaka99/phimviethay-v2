const jwt = require('jsonwebtoken');
const db = require('../config/database');

const AUTH_CACHE_TTL_MS = 30 * 1000;
const authCache = new Map();

const invalidateAuthCache = (userId) => {
    if (userId !== undefined && userId !== null) {
        authCache.delete(Number(userId));
    }
};

/**
 * Resolve live user state (role & ban status) from DB with a short TTL cache
 * so role changes, bans, and deletions take effect without hammering the DB.
 */
const resolveAuthUser = async (userId) => {
    const uid = Number(userId);
    if (!Number.isInteger(uid) || uid <= 0) return null;

    const now = Date.now();
    const cached = authCache.get(uid);
    if (cached && now - cached.ts < AUTH_CACHE_TTL_MS) {
        return cached.user;
    }

    const [rows] = await db.query(
        'SELECT id, role, banned_until FROM users WHERE id = ? LIMIT 1',
        [uid]
    );
    const user = rows[0] || null;
    if (user) {
        authCache.set(uid, { ts: now, user });
    } else {
        authCache.delete(uid);
    }
    return user;
};

const isBanned = (user) =>
    Boolean(user?.banned_until && new Date(user.banned_until) > new Date());

const verifyToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
    }

    // Bảo mật: Không dùng fallback string 'secretkey' nữa
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        console.error("❌ [System] Thiếu JWT_SECRET trong .env");
        return res.status(500).json({ message: 'Lỗi cấu hình server.' });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, secret);
    } catch (error) {
        return res.status(403).json({ message: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' });
    }

    try {
        const liveUser = await resolveAuthUser(decoded.id);
        if (!liveUser) {
            return res.status(401).json({ message: 'Tài khoản không tồn tại.' });
        }
        if (isBanned(liveUser)) {
            return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa.' });
        }
        req.user = { ...decoded, id: liveUser.id, role: liveUser.role };
        next();
    } catch (error) {
        console.error('❌ [Auth] Lỗi kiểm tra trạng thái tài khoản:', error);
        return res.status(500).json({ message: 'Lỗi xác thực tài khoản.' });
    }
};

verifyToken.resolveAuthUser = resolveAuthUser;
verifyToken.invalidateAuthCache = invalidateAuthCache;
verifyToken.isBanned = isBanned;

module.exports = verifyToken;