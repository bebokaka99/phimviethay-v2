const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/', verifyToken, notificationController.getNotifications);
router.post('/sync-favorites', verifyToken, notificationController.syncFavorites);
router.patch('/read-all', verifyToken, notificationController.markAllRead);
router.patch('/:id/read', verifyToken, notificationController.markRead);
router.delete('/:id', verifyToken, notificationController.deleteNotification);

module.exports = router;
