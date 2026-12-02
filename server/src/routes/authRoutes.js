const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/authController');
const passport = require('passport');
const jwt = require('jsonwebtoken');
const verifyToken = require('../middlewares/authMiddleware');

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau 15 phút.' }
});

// Single-use short-lived OAuth exchange codes (never expose JWTs in callback URLs)
const OAUTH_CODE_TTL_MS = 60 * 1000;
const oauthCodes = new Map();
const issueOAuthCode = (payload) => {
    const now = Date.now();
    if (oauthCodes.size > 100) {
        for (const [k, v] of oauthCodes.entries()) {
            if (v.expiresAt <= now) oauthCodes.delete(k);
        }
    }
    const code = crypto.randomBytes(24).toString('hex');
    oauthCodes.set(code, { ...payload, expiresAt: now + OAUTH_CODE_TTL_MS });
    return code;
};

// POST /api/auth/register
router.post('/register', authLimiter, authController.register);

// POST /api/auth/login
router.post('/login', authLimiter, authController.login);

// POST /api/auth/google/exchange
router.post('/google/exchange', authLimiter, (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code) {
        return res.status(400).json({ message: 'Thiếu mã xác thực Google.' });
    }
    const entry = oauthCodes.get(code);
    oauthCodes.delete(code); // single-use
    if (!entry || entry.expiresAt < Date.now()) {
        return res.status(400).json({ message: 'Mã xác thực Google đã hết hạn hoặc không hợp lệ.' });
    }
    res.json({ token: entry.accessToken, refreshToken: entry.refreshToken });
});

// GOOGLE AUTH
// Google login chỉ bật khi đủ credential (passport.js chỉ đăng ký strategy
// khi đủ GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL). Khi chưa cấu hình, trả 503
// rõ ràng thay vì để passport ném "Unknown authentication strategy".
const requireGoogleAuth = (req, res, next) => {
    if (!passport._strategy('google')) {
        return res.status(503).json({
            success: false,
            message: 'Google login chưa cấu hình. Vui lòng đăng nhập bằng email/mật khẩu.'
        });
    }
    next();
};

router.get('/google', requireGoogleAuth, passport.authenticate('google', { 
    scope: ['profile', 'email'], 
    session: false 
}));

router.get('/google/callback', 
    requireGoogleAuth,
    passport.authenticate('google', { 
        failureRedirect: `${process.env.CLIENT_URL || 'http://localhost:5173'}/login?error=google_failed`, 
        session: false 
    }),
    (req, res) => {
        const clientURL = process.env.CLIENT_URL || 'http://localhost:5173';
        try {
            const user = req.user;
            if (!user) {
                return res.redirect(`${clientURL}/login?error=google_failed`);
            }

            if (user.banned_until && new Date(user.banned_until) > new Date()) {
                const until = encodeURIComponent(new Date(user.banned_until).toLocaleString('vi-VN'));
                return res.redirect(`${clientURL}/login?error=banned&until=${until}`);
            }

            const secret = process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET;
            const refreshSecret = process.env.REFRESH_TOKEN_SECRET || secret;

            const accessToken = jwt.sign(
                { id: user.id, role: user.role },
                secret,
                { expiresIn: '30d' }
            );

            const refreshToken = jwt.sign(
                { id: user.id },
                refreshSecret,
                { expiresIn: '30d' }
            );

            const code = issueOAuthCode({ accessToken, refreshToken });
            res.redirect(`${clientURL}/login?code=${code}`);

        } catch (error) {
            console.error("Auth Callback Error:", error);
            res.redirect(`${clientURL}/login?error=server_error`);
        }
    }
);

// GET /api/auth/me
router.get('/me', verifyToken, authController.getMe);

module.exports = router;