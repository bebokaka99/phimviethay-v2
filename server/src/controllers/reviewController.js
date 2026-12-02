const Review = require('../models/Review');
const Notification = require('../models/Notification');
const db = require('../config/database');

exports.getReviews = async (req, res) => {
    try {
        const { sort, movie_slug, mine, user_id, page, limit } = req.query;
        const currentUserId = req.user?.id || 0;
        const parsedUserId = Number.parseInt(user_id, 10);
        const filterUserId = (mine === 'true' || mine === '1') && currentUserId
            ? currentUserId
            : (Number.isInteger(parsedUserId) && parsedUserId > 0 ? parsedUserId : null);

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

exports.getMovieRatingStats = async (req, res) => {
    try {
        const data = await Review.getMovieRatingStats(req.params.slug);
        res.json(data);
    } catch (error) {
        console.error('Error getting movie forum rating stats:', error);
        res.status(500).json({ message: 'Lỗi tải điểm đánh giá cộng đồng.' });
    }
};

exports.createReview = async (req, res) => {
    try {
        const { movie_slug, movie_name, movie_thumb, rating, feeling, title = '', content, is_spoil } = req.body;

        if (!movie_slug || !movie_name || !content || !content.trim()) {
            return res.status(400).json({ message: 'Vui lòng chọn phim và nhập nội dung bài viết.' });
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

        if (result?.liked) {
            Promise.resolve().then(async () => {
                try {
                    const [[revRow]] = await db.execute(
                        'SELECT user_id, movie_name FROM reviews WHERE id = ?',
                        [reviewId]
                    );
                    if (!revRow || Number(revRow.user_id) === Number(req.user.id)) return;
                    const [[actorRow]] = await db.execute(
                        'SELECT username, fullname FROM users WHERE id = ?',
                        [req.user.id]
                    );
                    const actorName = actorRow?.fullname || actorRow?.username || 'Một thành viên';
                    await Notification.create({
                        userId: revRow.user_id,
                        actorId: req.user.id,
                        type: 'review_like',
                        title: 'Đã thích bài viết của bạn',
                        message: `${actorName} đã thích bài đánh giá phim «${revRow.movie_name}» của bạn.`,
                        link: `/dien-dan?post=${reviewId}`,
                        dedupeKey: `review_like:${reviewId}:u${req.user.id}`,
                        meta: { review_id: reviewId, movie_name: revRow.movie_name },
                    });
                } catch { /* Bỏ qua lỗi tạo thông báo */ }
            });
        }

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
