const Review = require('../models/Review');

exports.getReviews = async (req, res) => {
    try {
        const { sort, movie_slug, page, limit } = req.query;
        const currentUserId = req.user?.id || 0;

        const data = await Review.getAll({
            sort,
            movie_slug,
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

exports.createReview = async (req, res) => {
    try {
        const { movie_slug, movie_name, movie_thumb, rating, title, content, is_spoil } = req.body;

        if (!movie_slug || !movie_name || !title || !content) {
            return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin đánh giá.' });
        }

        if (title.trim().length < 5) {
            return res.status(400).json({ message: 'Tiêu đề đánh giá cần ít nhất 5 ký tự.' });
        }

        if (content.trim().length < 20) {
            return res.status(400).json({ message: 'Nội dung đánh giá cần ít nhất 20 ký tự để đảm bảo chất lượng.' });
        }

        const insertId = await Review.create(req.user.id, {
            movie_slug,
            movie_name,
            movie_thumb,
            rating,
            title,
            content,
            is_spoil
        });

        res.status(201).json({
            message: 'Đăng đánh giá thành công! (+5 EXP)',
            reviewId: insertId
        });
    } catch (error) {
        console.error('Error creating review:', error);
        res.status(500).json({ message: 'Không thể tạo bài đánh giá, vui lòng thử lại sau.' });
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
            return res.status(403).json({ message: 'Bạn không có quyền xóa bài đánh giá này.' });
        }

        res.json({ message: 'Đã xóa bài đánh giá thành công.' });
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({ message: 'Lỗi xóa bài đánh giá.' });
    }
};
