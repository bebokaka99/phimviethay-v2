import axios from './axiosConfig';

export const getNotifications = async ({ limit = 25, offset = 0, sync = false } = {}) => {
    try {
        const params = { limit, offset };
        if (sync) params.sync = '1';
        const res = await axios.get('/notifications', { params });
        return res || { notifications: [], unreadCount: 0 };
    } catch (error) {
        console.error('getNotifications error:', error);
        return { notifications: [], unreadCount: 0 };
    }
};

export const syncFavoriteEpisodes = async () => {
    try {
        const res = await axios.post('/notifications/sync-favorites');
        return res || { checked: 0, updatedCount: 0, updates: [], notifications: [], unreadCount: 0 };
    } catch (error) {
        console.error('syncFavoriteEpisodes error:', error);
        throw error.response?.data?.message || 'Không thể kiểm tra tập mới.';
    }
};

export const markNotificationRead = async (id) => {
    try {
        return await axios.patch(`/notifications/${id}/read`);
    } catch (error) {
        console.error('markNotificationRead error:', error);
        return null;
    }
};

export const markAllNotificationsRead = async () => {
    try {
        return await axios.patch('/notifications/read-all');
    } catch (error) {
        console.error('markAllNotificationsRead error:', error);
        return null;
    }
};

export const deleteNotification = async (id) => {
    try {
        return await axios.delete(`/notifications/${id}`);
    } catch (error) {
        console.error('deleteNotification error:', error);
        return null;
    }
};
