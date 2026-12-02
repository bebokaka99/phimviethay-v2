const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const aiController = require('../controllers/aiController');
const verifyToken = require('../middlewares/authMiddleware');

const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Bạn trò chuyện quá nhanh, nghỉ tay vài phút nhé!' },
});

// Chỉ user đã đăng nhập mới được phép sử dụng tính năng thú cưng AI
router.post('/recommend', verifyToken, aiLimiter, aiController.recommend);
router.post('/companion-chat', verifyToken, aiLimiter, aiController.companionChat);

module.exports = router;
