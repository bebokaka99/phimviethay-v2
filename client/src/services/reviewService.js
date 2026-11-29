import axios from './axiosConfig';

export const getReviews = async ({ sort = 'latest', movie_slug = '', page = 1, limit = 15 } = {}) => {
    try {
        const params = { sort, page, limit };
        if (movie_slug) params.movie_slug = movie_slug;
        const res = await axios.get('/reviews', { params });
        return res || { reviews: [], pagination: { total: 0, page: 1, limit: 15, totalPages: 1 } };
    } catch (error) {
        console.error('getReviews Error:', error);
        return { reviews: [], pagination: { total: 0, page: 1, limit: 15, totalPages: 1 } };
    }
};

export const createReview = async (reviewData) => {
    try {
        const res = await axios.post('/reviews', reviewData);
        return res;
    } catch (error) {
        throw error.response?.data?.message || error.message || 'Lỗi khi đăng bài đánh giá';
    }
};

export const toggleLikeReview = async (id) => {
    try {
        const res = await axios.post(`/reviews/${id}/like`);
        return res;
    } catch (error) {
        throw error.response?.data?.message || 'Lỗi thả tim bài viết';
    }
};

export const deleteReview = async (id) => {
    try {
        const res = await axios.delete(`/reviews/${id}`);
        return res;
    } catch (error) {
        throw error.response?.data?.message || 'Lỗi khi xóa bài viết';
    }
};
