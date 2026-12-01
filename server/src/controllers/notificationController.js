const Notification = require('../models/Notification');

// GET /api/notifications — Lấy danh sách thông báo của user hiện tại (kèm kiểm tra Tủ phim định kỳ)
exports.getNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const limit = req.query.limit || 25;
        const offset = req.query.offset || 0;
        const forceSync = req.query.sync === '1' || req.query.sync === 'true';

        // Chạy kiểm tra Tủ phim tối đa 2.5s để không làm chậm lần mở thông báo đầu tiên
        await Promise.race([
            Notification.syncFavoritesLatestEpisodes(userId, { force: forceSync }),
            new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);

        const data = await Notification.getForUser(userId, { limit, offset });
        res.json(data);
    } catch (error) {
        console.error('Error getting notifications:', error);
        res.status(500).json({ message: 'Lỗi tải thông báo.' });
    }
};

// POST /api/notifications/sync-favorites — Kiểm tra ngay tập mới cho Tủ phim
exports.syncFavorites = async (req, res) => {
    try {
        const userId = req.user.id;
        const syncResult = await Notification.syncFavoritesLatestEpisodes(userId, { force: true });
        const data = await Notification.getForUser(userId, { limit: 25, offset: 0 });
        res.json({
            ...syncResult,
            ...data,
        });
    } catch (error) {
        console.error('Error syncing favorite episodes:', error);
        res.status(500).json({ message: 'Lỗi kiểm tra tập mới Tủ phim.' });
    }
};

// PATCH /api/notifications/:id/read
exports.markRead = async (req, res) => {
    try {
        const notifId = parseInt(req.params.id, 10);
        if (!notifId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const unreadCount = await Notification.markRead(req.user.id, notifId);
        res.json({ unreadCount });
    } catch (error) {
        console.error('Error marking notification read:', error);
        res.status(500).json({ message: 'Lỗi cập nhật thông báo.' });
    }
};

// PATCH /api/notifications/read-all
exports.markAllRead = async (req, res) => {
    try {
        const unreadCount = await Notification.markAllRead(req.user.id);
        res.json({ unreadCount });
    } catch (error) {
        console.error('Error marking all notifications read:', error);
        res.status(500).json({ message: 'Lỗi cập nhật thông báo.' });
    }
};

// DELETE /api/notifications/:id
exports.deleteNotification = async (req, res) => {
    try {
        const notifId = parseInt(req.params.id, 10);
        if (!notifId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const result = await Notification.deleteOne(req.user.id, notifId);
        res.json(result);
    } catch (error) {
        console.error('Error deleting notification:', error);
        res.status(500).json({ message: 'Lỗi xóa thông báo.' });
    }
};
