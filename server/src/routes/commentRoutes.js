const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const verifyToken = require('../middlewares/authMiddleware');
const jwt = require('jsonwebtoken');

// Middleware kiểm tra token nhưng không bắt buộc (cho API get comments)
const verifyTokenOptional = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token && process.env.JWT_SECRET) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const liveUser = await verifyToken.resolveAuthUser(decoded.id);
            if (liveUser && !verifyToken.isBanned(liveUser)) {
                req.user = { ...decoded, id: liveUser.id, role: liveUser.role };
            }
        } catch (e) {}
    }
    next();
};

router.get('/:slug', verifyTokenOptional, commentController.getComments);
router.post('/', verifyToken, commentController.addComment);
router.delete('/:id', verifyToken, commentController.deleteComment);
router.post('/:id/like', verifyToken, commentController.toggleLike);
module.exports = router;