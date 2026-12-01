const Review = require('../models/Review');

exports.getReviews = async (req, res) => {
    try {
        const { sort, movie_slug, mine, page, limit } = req.query;
        const currentUserId = req.user?.id || 0;
        const filterUserId = (mine === 'true' || mine === '1') && currentUserId ? currentUserId : null;

        const data = await Review.getAll({
            sort,
            movie_slug,
            user_id: filterUserId,
            page,
            limit,
            currentUserId
        });

        res.json(data);
    } catch (error) {
        console.error('Error getting reviews:', error);
        res.status(500).json({ message: 'Lỗi tải danh sách đánh giá.' });
    }
};

exports.getHighlights = async (req, res) => {
    try {
        const data = await Review.getHighlights();
        res.json(data);
    } catch (error) {
        console.error('Error getting forum highlights:', error);
        res.status(500).json({ message: 'Lỗi tải dữ liệu nổi bật.' });
    }
};

exports.createReview = async (req, res) => {
    try {
        const { movie_slug, movie_name, movie_thumb, rating, feeling, title = '', content, is_spoil } = req.body;

        if (!movie_slug || !movie_name || !content) {
            return res.status(400).json({ message: 'Vui lòng chọn phim và nhập nội dung cảm nhận.' });
        }

        if (content.trim().length < 10) {
            return res.status(400).json({ message: 'Nội dung cảm nhận cần ít nhất 10 ký tự.' });
        }

        const insertId = await Review.create(req.user.id, {
            movie_slug,
            movie_name,
            movie_thumb,
            rating,
            feeling,
            title,
            content,
            is_spoil
        });

        res.status(201).json({
            message: 'Đăng bài thành công! (+5 EXP)',
            reviewId: insertId
        });
    } catch (error) {
        console.error('Error creating review:', error);
        res.status(500).json({ message: 'Không thể đăng bài viết, vui lòng thử lại sau.' });
    }
};

exports.toggleLike = async (req, res) => {
    try {
        const reviewId = parseInt(req.params.id, 10);
        if (!reviewId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const result = await Review.toggleLike(req.user.id, reviewId);
        res.json(result);
    } catch (error) {
        console.error('Error toggling like review:', error);
        res.status(500).json({ message: 'Lỗi thực hiện thao tác thích bài viết.' });
    }
};

exports.deleteReview = async (req, res) => {
    try {
        const reviewId = parseInt(req.params.id, 10);
        if (!reviewId) return res.status(400).json({ message: 'ID không hợp lệ' });

        const success = await Review.delete(reviewId, req.user.id, req.user.role);
        if (!success) {
            return res.status(403).json({ message: 'Bạn không có quyền xóa bài viết này.' });
        }

        res.json({ message: 'Đã xóa bài viết thành công.' });
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({ message: 'Lỗi xóa bài viết.' });
    }
};
