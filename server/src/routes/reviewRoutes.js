const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const reviewController = require('../controllers/reviewController');
const verifyToken = require('../middlewares/authMiddleware');

const optionalAuth = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token && process.env.JWT_SECRET) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const liveUser = await verifyToken.resolveAuthUser(decoded.id);
            if (liveUser && !verifyToken.isBanned(liveUser)) {
                req.user = { ...decoded, id: liveUser.id, role: liveUser.role };
            }
        } catch { /* Bỏ qua token nếu không hợp lệ */ }
    }
    next();
};

router.get('/', optionalAuth, reviewController.getReviews);
router.get('/highlights', reviewController.getHighlights);
router.get('/movie/:slug/stats', reviewController.getMovieRatingStats);
router.post('/', verifyToken, reviewController.createReview);
router.post('/:id/like', verifyToken, reviewController.toggleLike);
router.delete('/:id', verifyToken, reviewController.deleteReview);

module.exports = router;
