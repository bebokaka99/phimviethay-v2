import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaComments, FaStar, FaHeart, FaRegHeart, FaTrashAlt,
    FaSearch, FaCheckCircle, FaExclamationTriangle, FaEye,
    FaPlus, FaFilm, FaFire, FaSortAmountDown, FaTimes, FaSpinner
} from 'react-icons/fa';
import UserAvatar from '../components/common/UserAvatar';
import { calculateLevel } from '../utils/levelUtils';
import { getRoleLabel } from '../utils/roleLabel';
import { getCurrentUser, getWatchHistory } from '../services/authService';
import { searchMovies } from '../services/movieService';
import { getReviews, createReview, toggleLikeReview, deleteReview } from '../services/reviewService';

const Forum = () => {
    const navigate = useNavigate();
    const currentUser = getCurrentUser();

    // State danh sách reviews & bộ lọc
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sort, setSort] = useState('latest'); // 'latest' | 'top_rated' | 'most_liked'
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalReviews, setTotalReviews] = useState(0);

    // Spoiler revealed state (set of review ids)
    const [revealedSpoilers, setRevealedSpoilers] = useState(new Set());

    // Modal viết review
    const [showModal, setShowModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [toastMsg, setToastMsg] = useState('');

    // Form state
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [movieSearchQuery, setMovieSearchQuery] = useState('');
    const [movieSearchResults, setMovieSearchResults] = useState([]);
    const [searchingMovie, setSearchingMovie] = useState(false);
    const [watchHistoryMovies, setWatchHistoryMovies] = useState([]);
    const [rating, setRating] = useState(10);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [isSpoil, setIsSpoil] = useState(false);
    const [formError, setFormError] = useState('');

    const searchTimerRef = useRef(null);

    const showToast = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(''), 3500);
    };

    // Tải danh sách reviews
    const fetchReviewsList = async (targetSort = sort, targetPage = page) => {
        setLoading(true);
        try {
            const data = await getReviews({ sort: targetSort, page: targetPage, limit: 12 });
            setReviews(data?.reviews || []);
            setTotalPages(data?.pagination?.totalPages || 1);
            setTotalReviews(data?.pagination?.total || 0);
        } catch (error) {
            console.error('Error loading reviews:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReviewsList(sort, page);
    }, [sort, page]);

    // Khi mở modal: nạp lịch sử xem phim của user để gợi ý review nhanh
    useEffect(() => {
        if (showModal && currentUser) {
            getWatchHistory().then(history => {
                if (Array.isArray(history)) {
                    // Lọc trùng theo movie_slug
                    const map = new Map();
                    history.forEach(h => {
                        if (h.movie_slug && !map.has(h.movie_slug)) {
                            map.set(h.movie_slug, {
                                name: h.movie_name || h.movie_slug,
                                slug: h.movie_slug,
                                thumb_url: h.movie_thumb
                            });
                        }
                    });
                    setWatchHistoryMovies(Array.from(map.values()).slice(0, 10));
                }
            }).catch(() => {});
        }
    }, [showModal, currentUser]);

    // Tìm kiếm phim khi người dùng gõ tìm phim trong modal
    const handleMovieSearchInput = (val) => {
        setMovieSearchQuery(val);
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        if (!val.trim()) {
            setMovieSearchResults([]);
            setSearchingMovie(false);
            return;
        }

        setSearchingMovie(true);
        searchTimerRef.current = setTimeout(async () => {
            try {
                const res = await searchMovies(val.trim(), 1);
                setMovieSearchResults(res?.data?.items?.slice(0, 6) || []);
            } catch {
                setMovieSearchResults([]);
            } finally {
                setSearchingMovie(false);
            }
        }, 350);
    };

    // Toggle like review
    const handleToggleLike = async (revId) => {
        if (!currentUser) {
            showToast('Vui lòng đăng nhập để thích bài viết!');
            return;
        }

        try {
            const res = await toggleLikeReview(revId);
            setReviews(prev => prev.map(r => {
                if (r.id === revId) {
                    const nextLiked = res.liked;
                    const nextCount = nextLiked ? r.likes_count + 1 : Math.max(r.likes_count - 1, 0);
                    return { ...r, is_liked: nextLiked, likes_count: nextCount };
                }
                return r;
            }));
        } catch {
            showToast('Có lỗi xảy ra, vui lòng thử lại.');
        }
    };

    // Xóa bài review
    const handleDeleteReview = async (revId) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa bài đánh giá này?')) return;
        try {
            await deleteReview(revId);
            setReviews(prev => prev.filter(r => r.id !== revId));
            setTotalReviews(prev => Math.max(prev - 1, 0));
            showToast('Đã xóa bài đánh giá thành công.');
        } catch (err) {
            showToast(typeof err === 'string' ? err : 'Không thể xóa bài đánh giá.');
        }
    };

    // Gửi form tạo review
    const handleSubmitReview = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!selectedMovie) {
            setFormError('Vui lòng chọn bộ phim bạn muốn đánh giá.');
            return;
        }
        if (!title.trim() || title.trim().length < 5) {
            setFormError('Tiêu đề đánh giá cần ít nhất 5 ký tự.');
            return;
        }
        if (!content.trim() || content.trim().length < 20) {
            setFormError('Nội dung đánh giá cần ít nhất 20 ký tự để chia sẻ chi tiết.');
            return;
        }

        setSubmitting(true);
        try {
            await createReview({
                movie_slug: selectedMovie.slug,
                movie_name: selectedMovie.name,
                movie_thumb: selectedMovie.thumb_url || selectedMovie.poster_url || '',
                rating,
                title: title.trim(),
                content: content.trim(),
                is_spoil: isSpoil ? 1 : 0
            });

            setShowModal(false);
            setSelectedMovie(null);
            setTitle('');
            setContent('');
            setIsSpoil(false);
            setRating(10);
            showToast('Đăng bài đánh giá thành công! (+5 EXP 🎉)');
            fetchReviewsList(sort, 1);
        } catch (err) {
            setFormError(typeof err === 'string' ? err : 'Lỗi khi gửi bài đánh giá.');
        } finally {
            setSubmitting(false);
        }
    };

    const toggleSpoiler = (id) => {
        setRevealedSpoilers(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const formatDate = (dateStr) => {
        try {
            const d = new Date(dateStr);
            return d.toLocaleDateString('vi-VN', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
        } catch { return dateStr; }
    };

    return (
        <div className="min-h-screen bg-[#0a0e17] text-white pt-24 pb-16 font-sans">
            <Helmet>
                <title>Diễn Đàn Điện Ảnh — Đánh Giá Phim | PhimVietHay</title>
                <meta name="description" content="Cộng đồng đánh giá phim chân thật, thảo luận sôi nổi và chia sẻ cảm nhận điện ảnh đa chiều." />
            </Helmet>

            {toastMsg && (
                <div className="fixed top-20 right-4 z-[200] bg-black/90 backdrop-blur-md border border-[var(--accent)] text-white px-5 py-3 rounded-xl shadow-2xl animate-fade-in flex items-center gap-2 text-sm font-bold">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-ping"></span>
                    {toastMsg}
                </div>
            )}

            <div className="container mx-auto px-4 max-w-5xl">
                {/* HERO BANNER */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-950/40 via-black/60 to-purple-950/30 border border-white/10 p-6 md:p-10 mb-8 backdrop-blur-xl shadow-2xl">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-red-600/10 rounded-full blur-[100px] pointer-events-none"></div>
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div>
                            <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-black tracking-widest uppercase mb-2">
                                <FaComments className="text-sm" /> Cộng Đồng Mọt Phim
                            </div>
                            <h1 className="text-2xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-200 to-gray-400 mb-2">
                                Diễn Đàn & Đánh Giá Phim
                            </h1>
                            <p className="text-gray-400 text-xs md:text-sm max-w-xl leading-relaxed">
                                Nơi những góc nhìn điện ảnh được tỏa sáng. Xem phim, viết cảm nhận chân thật, tích lũy EXP và cùng nhau thảo luận văn minh.
                            </p>
                        </div>
                        <button
                            onClick={() => {
                                if (!currentUser) {
                                    showToast('Vui lòng đăng nhập để viết bài đánh giá!');
                                    setTimeout(() => navigate('/login'), 1200);
                                } else {
                                    setShowModal(true);
                                }
                            }}
                            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] hover:from-[var(--accent-hover)] hover:to-[var(--accent)] text-white text-sm font-bold shadow-lg shadow-red-900/40 hover:scale-105 active:scale-95 transition-all whitespace-nowrap self-start md:self-auto"
                        >
                            <FaPlus className="text-xs" /> Viết Đánh Giá Mới
                        </button>
                    </div>
                </div>

                {/* FILTER & STATS BAR */}
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6 bg-black/40 border border-white/10 p-2 md:p-3 rounded-2xl backdrop-blur-xl">
                    <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
                        <button
                            onClick={() => { setSort('latest'); setPage(1); }}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                                sort === 'latest'
                                    ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white shadow-md'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <FaFire className="text-xs" /> Mới Nhất
                        </button>
                        <button
                            onClick={() => { setSort('top_rated'); setPage(1); }}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                                sort === 'top_rated'
                                    ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white shadow-md'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <FaStar className="text-xs text-yellow-400" /> Đánh Giá Cao
                        </button>
                        <button
                            onClick={() => { setSort('most_liked'); setPage(1); }}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                                sort === 'most_liked'
                                    ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white shadow-md'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <FaHeart className="text-xs text-red-500" /> Sôi Nổi Nhất
                        </button>
                    </div>
                    <div className="text-xs text-gray-400 px-3 py-1 font-medium hidden sm:block">
                        Tổng cộng: <span className="text-white font-bold">{totalReviews}</span> bài đánh giá
                    </div>
                </div>

                {/* REVIEWS FEED */}
                {loading ? (
                    <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-500">
                        <FaSpinner className="animate-spin text-3xl text-[var(--accent)]" />
                        <p className="text-sm">Đang tải danh sách bài đánh giá...</p>
                    </div>
                ) : reviews.length === 0 ? (
                    <div className="py-20 text-center bg-black/20 border border-white/5 rounded-3xl p-8">
                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 text-gray-500 text-2xl">
                            <FaComments />
                        </div>
                        <h3 className="text-lg font-bold text-gray-300 mb-2">Chưa có bài đánh giá nào</h3>
                        <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">
                            Hãy là người đầu tiên chia sẻ cảm nhận về bộ phim bạn vừa thưởng thức!
                        </p>
                        <button
                            onClick={() => setShowModal(true)}
                            className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold hover:bg-[var(--accent-hover)] transition"
                        >
                            Viết Đánh Giá Ngay
                        </button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {reviews.map((rev) => {
                            const isRevealed = revealedSpoilers.has(rev.id);
                            const authorLevel = calculateLevel(rev.exp || 0);

                            return (
                                <article
                                    key={rev.id}
                                    className="bg-black/40 hover:bg-black/55 border border-white/10 hover:border-white/20 rounded-2xl p-5 md:p-6 transition-all shadow-xl backdrop-blur-xl relative group"
                                >
                                    {/* HEADER BÀI VIẾT: TÁC GIẢ & BADGES */}
                                    <div className="flex items-start justify-between gap-4 mb-4">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar user={rev} className="w-10 h-10 md:w-11 md:h-11" />
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-bold text-sm text-white hover:text-[var(--accent)] transition">
                                                        {rev.fullname || rev.username}
                                                    </span>
                                                    {rev.role === 'admin' || rev.role === 'super_admin' ? (
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600/20 text-red-400 border border-red-500/30">
                                                            {getRoleLabel(rev.role)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                            Cấp {authorLevel.level} • {authorLevel.title}
                                                        </span>
                                                    )}
                                                    {Boolean(rev.is_verified_watcher) && (
                                                        <span className="flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full" title="Người dùng đã xem phim này trên hệ thống">
                                                            <FaCheckCircle className="text-[9px]" /> Đã xem phim
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-gray-500">
                                                    {formatDate(rev.created_at)}
                                                </span>
                                            </div>
                                        </div>

                                        {/* ĐIỂM ĐÁNH GIÁ SAO & NÚT XÓA */}
                                        <div className="flex items-center gap-2">
                                            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 font-black text-xs">
                                                <FaStar className="text-[11px]" />
                                                <span>{rev.rating}</span>
                                                <span className="text-yellow-400/50 text-[10px] font-normal">/10</span>
                                            </div>
                                            {(currentUser?.role === 'admin' || currentUser?.role === 'super_admin' || currentUser?.id === rev.user_id) && (
                                                <button
                                                    onClick={() => handleDeleteReview(rev.id)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-white/5 transition"
                                                    title="Xóa bài viết"
                                                >
                                                    <FaTrashAlt size={12} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* PHIM ĐƯỢC ĐÁNH GIÁ (CARD NHỎ GỌI TỚI XEM PHIM) */}
                                    <Link
                                        to={`/phim/${rev.movie_slug}`}
                                        className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all mb-4 group/film"
                                    >
                                        {rev.movie_thumb ? (
                                            <img
                                                src={rev.movie_thumb}
                                                alt={rev.movie_name}
                                                className="w-9 h-12 rounded-lg object-cover flex-shrink-0"
                                            />
                                        ) : (
                                            <div className="w-9 h-12 rounded-lg bg-gray-800 flex items-center justify-center text-gray-500 flex-shrink-0">
                                                <FaFilm size={14} />
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[11px] text-gray-400 uppercase tracking-wider font-bold">Đánh giá phim:</div>
                                            <div className="text-sm font-bold text-white group-hover/film:text-[var(--accent)] transition truncate">
                                                {rev.movie_name}
                                            </div>
                                        </div>
                                    </Link>

                                    {/* TIÊU ĐỀ BÀI ĐÁNH GIÁ */}
                                    <h2 className="text-base md:text-lg font-bold text-white mb-2 leading-snug">
                                        {rev.title}
                                    </h2>

                                    {/* NỘI DUNG (HỖ TRỢ SPOILER WARNING) */}
                                    {Boolean(rev.is_spoil) && !isRevealed ? (
                                        <div className="relative rounded-xl border border-amber-500/20 bg-amber-950/20 p-4 my-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                                                <FaExclamationTriangle />
                                                <span>Bài viết có tiết lộ nội dung (Spoiler)</span>
                                            </div>
                                            <button
                                                onClick={() => toggleSpoiler(rev.id)}
                                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition"
                                            >
                                                <FaEye size={12} /> Bấm để xem nội dung
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-line mb-4 font-normal">
                                            {rev.content}
                                        </div>
                                    )}

                                    {/* FOOTER: NÚT THẢ TIM & THẢO LUẬN */}
                                    <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs text-gray-400">
                                        <button
                                            onClick={() => handleToggleLike(rev.id)}
                                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                                                rev.is_liked
                                                    ? 'text-red-500 bg-red-500/10 font-bold'
                                                    : 'hover:text-red-400 hover:bg-white/5'
                                            }`}
                                        >
                                            {rev.is_liked ? <FaHeart className="text-red-500" /> : <FaRegHeart />}
                                            <span>{rev.likes_count > 0 ? rev.likes_count : 'Thích'}</span>
                                        </button>

                                        <Link
                                            to={`/phim/${rev.movie_slug}#episodes-section`}
                                            className="hover:text-white transition flex items-center gap-1"
                                        >
                                            <FaFilm className="text-xs text-[var(--accent)]" /> Xem Phim
                                        </Link>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                {/* PHÂN TRANG */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2 mt-10">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                            <button
                                key={p}
                                onClick={() => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                className={`w-9 h-9 rounded-xl text-xs font-bold transition-all ${
                                    page === p
                                        ? 'bg-[var(--accent)] text-white shadow-lg shadow-red-900/30'
                                        : 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10'
                                }`}
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* MODAL VIẾT ĐÁNH GIÁ */}
            {showModal && (
                <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-[#0f141f] border border-white/15 rounded-3xl max-w-xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar">
                        <button
                            onClick={() => { setShowModal(false); setSelectedMovie(null); setFormError(''); }}
                            className="absolute top-5 right-5 text-gray-400 hover:text-white p-2 rounded-full hover:bg-white/5 transition"
                        >
                            <FaTimes size={16} />
                        </button>

                        <h2 className="text-xl font-extrabold text-white mb-1 flex items-center gap-2">
                            <FaComments className="text-[var(--accent)]" /> Viết Đánh Giá Phim
                        </h2>
                        <p className="text-xs text-gray-400 mb-6">
                            Chia sẻ góc nhìn của bạn về bộ phim. Mỗi bài đánh giá chất lượng giúp bạn nhận <strong className="text-amber-400">+5 EXP</strong>!
                        </p>

                        {formError && (
                            <div className="mb-4 p-3 rounded-xl bg-red-600/15 border border-red-600/30 text-red-400 text-xs font-bold">
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmitReview} className="space-y-5">
                            {/* BƯỚC 1: CHỌN PHIM */}
                            <div>
                                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                                    1. Chọn bộ phim bạn muốn đánh giá *
                                </label>
                                {selectedMovie ? (
                                    <div className="flex items-center justify-between p-3 rounded-xl bg-white/10 border border-white/15">
                                        <div className="flex items-center gap-3">
                                            {selectedMovie.thumb_url && (
                                                <img src={selectedMovie.thumb_url} alt="" className="w-10 h-14 rounded-lg object-cover" />
                                            )}
                                            <div>
                                                <div className="font-bold text-sm text-white">{selectedMovie.name}</div>
                                                <div className="text-[11px] text-gray-400">/{selectedMovie.slug}</div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMovie(null)}
                                            className="text-xs font-bold text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg hover:bg-white/5 transition"
                                        >
                                            Đổi phim
                                        </button>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="relative mb-3">
                                            <input
                                                type="text"
                                                value={movieSearchQuery}
                                                onChange={(e) => handleMovieSearchInput(e.target.value)}
                                                placeholder="Tìm phim theo tên (ví dụ: One Piece, Mai, Gia Nghiệp)..."
                                                className="w-full bg-black/40 border border-white/10 rounded-xl pl-3 pr-10 py-2.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[var(--accent)]"
                                            />
                                            {searchingMovie ? (
                                                <FaSpinner className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs" />
                                            ) : (
                                                <FaSearch className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs" />
                                            )}
                                        </div>

                                        {/* KẾT QUẢ TÌM KIẾM */}
                                        {movieSearchResults.length > 0 && (
                                            <div className="mb-3 space-y-1 bg-black/40 p-2 rounded-xl border border-white/10 max-h-40 overflow-y-auto custom-scrollbar">
                                                {movieSearchResults.map((m) => (
                                                    <div
                                                        key={m.slug}
                                                        onClick={() => { setSelectedMovie(m); setMovieSearchResults([]); setMovieSearchQuery(''); }}
                                                        className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-white/10 cursor-pointer transition text-xs"
                                                    >
                                                        {m.thumb_url && <img src={m.thumb_url} alt="" className="w-6 h-8 rounded object-cover" />}
                                                        <span className="font-bold text-white truncate">{m.name}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* GỢI Ý TỪ LỊCH SỬ XEM */}
                                        {watchHistoryMovies.length > 0 && (
                                            <div>
                                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-2">
                                                    Phim bạn đã xem gần đây:
                                                </div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {watchHistoryMovies.map((m) => (
                                                        <button
                                                            key={m.slug}
                                                            type="button"
                                                            onClick={() => setSelectedMovie(m)}
                                                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-300 hover:text-white transition flex items-center gap-1.5 truncate max-w-[200px]"
                                                        >
                                                            <FaCheckCircle className="text-[10px] text-green-400" />
                                                            <span className="truncate">{m.name}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* BƯỚC 2: CHỌN ĐIỂM SỐ */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                                        2. Đánh giá chất lượng:
                                    </label>
                                    <span className="text-sm font-black text-yellow-400 flex items-center gap-1">
                                        <FaStar /> {rating} / 10
                                    </span>
                                </div>
                                <div className="flex items-center gap-1 justify-between bg-black/40 p-3 rounded-xl border border-white/10">
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setRating(star)}
                                            className={`w-7 h-7 md:w-8 md:h-8 rounded-lg font-black text-xs transition-all ${
                                                rating >= star
                                                    ? 'bg-yellow-500 text-black shadow-md'
                                                    : 'bg-white/5 text-gray-500 hover:bg-white/10'
                                            }`}
                                        >
                                            {star}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* BƯỚC 3: TIÊU ĐỀ */}
                            <div>
                                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                                    3. Tiêu đề bài viết *
                                </label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Tóm tắt cảm xúc (VD: Cốt truyện đỉnh cao, diễn xuất vượt mong đợi)..."
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[var(--accent)]"
                                    maxLength={150}
                                />
                            </div>

                            {/* BƯỚC 4: NỘI DUNG */}
                            <div>
                                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                                    4. Nội dung đánh giá chi tiết *
                                </label>
                                <textarea
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    rows={5}
                                    placeholder="Chia sẻ chi tiết cảm nhận của bạn về diễn biến, hình ảnh, âm thanh, diễn xuất..."
                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-gray-500 outline-none focus:border-[var(--accent)] resize-none"
                                />
                            </div>

                            {/* SPOILER CHECKBOX */}
                            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                                <input
                                    type="checkbox"
                                    id="spoil-check"
                                    checked={isSpoil}
                                    onChange={(e) => setIsSpoil(e.target.checked)}
                                    className="accent-amber-500 rounded cursor-pointer"
                                />
                                <label htmlFor="spoil-check" className="text-xs text-amber-200 cursor-pointer select-none">
                                    Bài viết có tiết lộ nội dung quan trọng (Spoiler) - Nội dung sẽ được ẩn làm mờ để tránh làm phiền người chưa xem.
                                </label>
                            </div>

                            {/* ACTIONS */}
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 hover:text-white transition"
                                >
                                    Hủy bỏ
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white text-xs font-bold shadow-lg shadow-red-900/40 hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {submitting ? <FaSpinner className="animate-spin" /> : 'Đăng Bài Đánh Giá'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Forum;
