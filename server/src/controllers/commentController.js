const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const db = require('../config/database');

exports.getComments = async (req, res) => {
    try {
        const { slug } = req.params;
        const { episode } = req.query;
        // Lấy userId từ token (nếu có) để check trạng thái Like
        const userId = req.user ? req.user.id : 0;

        const comments = await Comment.getByContext(slug, episode, userId);
        res.json(comments);
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.addComment = async (req, res) => {
    try {
        const { movieSlug, episodeSlug, content, parentId } = req.body;

        if (!content || !content.trim()) return res.status(400).json({ message: 'Content required' });

        await Comment.add(req.user.id, movieSlug, episodeSlug, content, parentId);

        // Bắn thông báo cho chủ bình luận gốc (nếu reply) & chủ bài viết Diễn đàn (nếu bình luận dưới review)
        Promise.resolve().then(async () => {
            try {
                const actorId = Number(req.user.id);
                const [[actorRow]] = await db.execute(
                    'SELECT username, fullname FROM users WHERE id = ?',
                    [actorId]
                );
                const actorName = actorRow?.fullname || actorRow?.username || 'Một thành viên';
                const isForumReview = typeof movieSlug === 'string' && movieSlug.startsWith('forum-review-');
                const reviewId = isForumReview ? parseInt(movieSlug.replace('forum-review-', ''), 10) : null;
                const defaultLink = isForumReview
                    ? `/dien-dan?post=${reviewId}&openComments=1`
                    : (episodeSlug && episodeSlug !== 'undefined' && episodeSlug !== 'null'
                        ? `/xem-phim/${movieSlug}`
                        : `/phim/${movieSlug}`);

                let parentUserId = null;
                if (parentId) {
                    const [[parentRow]] = await db.execute(
                        'SELECT user_id FROM comments WHERE id = ?',
                        [parentId]
                    );
                    if (parentRow && Number(parentRow.user_id) !== actorId) {
                        parentUserId = Number(parentRow.user_id);
                        await Notification.create({
                            userId: parentUserId,
                            actorId,
                            type: 'comment_reply',
                            title: 'Có phản hồi bình luận của bạn',
                            message: `${actorName} đã trả lời bình luận của bạn: "${content.trim().slice(0, 80)}${content.trim().length > 80 ? '...' : ''}"`,
                            link: defaultLink,
                            meta: { movie_slug: movieSlug, review_id: reviewId },
                        });
                    }
                }

                if (isForumReview && reviewId) {
                    const [[revRow]] = await db.execute(
                        'SELECT user_id, movie_name FROM reviews WHERE id = ?',
                        [reviewId]
                    );
                    if (revRow && Number(revRow.user_id) !== actorId && Number(revRow.user_id) !== parentUserId) {
                        await Notification.create({
                            userId: revRow.user_id,
                            actorId,
                            type: 'review_comment',
                            title: 'Bình luận mới trên bài viết',
                            message: `${actorName} đã bình luận vào bài viết phim «${revRow.movie_name}»: "${content.trim().slice(0, 80)}${content.trim().length > 80 ? '...' : ''}"`,
                            link: `/dien-dan?post=${reviewId}&openComments=1`,
                            meta: { review_id: reviewId, movie_name: revRow.movie_name },
                        });
                    }
                }
            } catch { /* Bỏ qua lỗi tạo thông báo */ }
        });

        // Trả về list mới nhất để update UI ngay lập tức
        const newComments = await Comment.getByContext(movieSlug, episodeSlug, req.user.id);
        res.json(newComments);
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.toggleLike = async (req, res) => {
    try {
        await Comment.toggleLike(req.user.id, req.params.id);
        res.json({ message: 'Success' });
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.deleteComment = async (req, res) => {
    try {
        const success = await Comment.delete(req.params.id, req.user.id, req.user.role);
        if (!success) return res.status(403).json({ message: 'Forbidden' });

        res.json({ message: 'Deleted' });
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
};