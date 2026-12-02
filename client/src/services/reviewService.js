import axios from './axiosConfig';

export const getReviews = async ({ sort = 'latest', movie_slug = '', mine = false, user_id = null, page = 1, limit = 15 } = {}) => {
    try {
        const params = { sort, page, limit };
        if (movie_slug) params.movie_slug = movie_slug;
        if (mine) params.mine = 'true';
        if (user_id) params.user_id = user_id;
        const res = await axios.get('/reviews', { params });
        return res || { reviews: [], pagination: { total: 0, page: 1, limit: 15, totalPages: 1 } };
    } catch (error) {
        console.error('getReviews Error:', error);
        return { reviews: [], pagination: { total: 0, page: 1, limit: 15, totalPages: 1 } };
    }
};

export const getForumHighlights = async () => {
    try {
        const res = await axios.get('/reviews/highlights');
        return res || { topUsers: [], hotMovies: [] };
    } catch (error) {
        console.error('getForumHighlights Error:', error);
        return { topUsers: [], hotMovies: [] };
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

export const getMovieRatingStats = async (slug) => {
    if (!slug) return { movie_slug: '', reviewCount: 0, avgRating: null };
    try {
        const res = await axios.get(`/reviews/movie/${encodeURIComponent(slug)}/stats`);
        return res || { movie_slug: slug, reviewCount: 0, avgRating: null };
    } catch {
        return { movie_slug: slug, reviewCount: 0, avgRating: null };
    }
};
