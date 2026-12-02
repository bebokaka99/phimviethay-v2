import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaStar, FaHeart, FaRegHeart, FaTrashAlt, FaSearch, FaCheckCircle,
    FaExclamationTriangle, FaEye, FaFilm, FaFire, FaTimes, FaSpinner,
    FaTrophy, FaRegCommentDots, FaSmile, FaUserEdit, FaHistory, FaBookmark,
    FaVideo, FaLayerGroup, FaArrowRight
} from 'react-icons/fa';
import Logo from '../components/common/Logo';
import UserAvatar from '../components/common/UserAvatar';
import CommentSection from '../components/comments/CommentSection';
import MovieCard from '../components/movies/MovieCard';
import { SECTION_THEMES } from '../components/movies/MovieRow';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { calculateLevel } from '../utils/levelUtils';
import { getRoleLabel } from '../utils/roleLabel';
import { getCurrentUser, getMe, getWatchHistory } from '../services/authService';
import { getHomeData, searchMovies } from '../services/movieService';
import {
    getReviews, getForumHighlights, createReview,
    toggleLikeReview, deleteReview
} from '../services/reviewService';

// Danh sách cảm xúc kiểu Facebook
const FEELINGS = [
    { id: 'masterpiece', icon: '😍', label: 'Tuyệt phẩm' },
    { id: 'touched', icon: '😭', label: 'Xúc động' },
    { id: 'hilarious', icon: '😂', label: 'Cười xỉu' },
    { id: 'mindblown', icon: '🤯', label: 'Xoắn não' },
    { id: 'hyped', icon: '🔥', label: 'Cuốn cực' },
    { id: 'thrilled', icon: '😱', label: 'Hồi hộp' },
    { id: 'sleepy', icon: '🥱', label: 'Buồn ngủ' },
    { id: 'angry', icon: '😡', label: 'Ức chế' },
];

// Bảng icon nhanh để chèn vào nội dung bài viết
const QUICK_EMOJIS = [
    '🎬', '🍿', '🔥', '⭐', '💯', '❤️', '😍', '😭',
    '😂', '🤯', '😱', '👏', '👍', '💔', '🥱', '😡',
    '✨', '🎭', '🥳', '🥰', '😎', '🤔', '👀', '🙌'
];

const timeAgo = (dateString) => {
    if (!dateString) return '';
    let dateStr = String(dateString);
    if (!dateStr.includes('Z') && !dateStr.includes('+')) dateStr += 'Z';
    const date = new Date(dateStr);
    const now = new Date();
    let seconds = Math.floor((now - date) / 1000);
    if (seconds > 21000 && seconds < 29000) seconds -= 25200;
    if (seconds < 60) return 'Vừa xong';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} phút trước`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} ngày trước`;
    return date.toLocaleDateString('vi-VN');
};

const Forum = () => {
    const navigate = useNavigate();
    const [currentUser, setCurrentUser] = useState(getCurrentUser());

    const [searchParams] = useSearchParams();
    const targetPostParam = parseInt(searchParams.get('post') || '', 10) || null;
    const shouldOpenCommentsParam = searchParams.get('openComments') === '1';
    const initialMovieSlug = searchParams.get('movie') || '';
    const initialMovieName = searchParams.get('movieName') || '';

    // Feed state
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sort, setSort] = useState('latest'); // 'latest' | 'top_rated' | 'most_liked'
    const [onlyMine, setOnlyMine] = useState(false);
    const [filterMovie, setFilterMovie] = useState(() => (
        initialMovieSlug ? { slug: initialMovieSlug, name: initialMovieName || initialMovieSlug } : null
    ));
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalReviews, setTotalReviews] = useState(0);

    // Sidebar Right data
    const [highlights, setHighlights] = useState({ topUsers: [], hotMovies: [] });
    const [recommendedMovies, setRecommendedMovies] = useState([]);
    const [loadingSidebar, setLoadingSidebar] = useState(true);

    // Interactive post states
    const [revealedSpoilers, setRevealedSpoilers] = useState(new Set());
    const [openComments, setOpenComments] = useState({}); // { [reviewId]: boolean }
    const [highlightedPostId, setHighlightedPostId] = useState(null);

    // Modal state
    const [showModal, setShowModal] = useState(false);
    useLockBodyScroll(showModal);
    const [submitting, setSubmitting] = useState(false);
    const [toastMsg, setToastMsg] = useState('');

    // Form state (Không còn tiêu đề, chỉ chọn phim + rating + cảm xúc + nội dung)
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [movieSearchQuery, setMovieSearchQuery] = useState('');
    const [movieSearchResults, setMovieSearchResults] = useState([]);
    const [searchingMovie, setSearchingMovie] = useState(false);
    const [watchHistoryMovies, setWatchHistoryMovies] = useState([]);
    const [rating, setRating] = useState(10);
    const [selectedFeeling, setSelectedFeeling] = useState(null); // { icon, label }
    const [showFeelingPicker, setShowFeelingPicker] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [content, setContent] = useState('');
    const [isSpoil, setIsSpoil] = useState(false);
    const [formError, setFormError] = useState('');

    const searchTimerRef = useRef(null);
    const textareaRef = useRef(null);
    const mainFeedRef = useRef(null);

    const showToast = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(''), 3500);
    };

    // Cập nhật thông tin user mới nhất (EXP, Khung Avatar) khi vào trang
    useEffect(() => {
        if (localStorage.getItem('token')) {
            getMe().then((u) => {
                if (u) setCurrentUser(u);
            }).catch(() => {});
        }
    }, []);

    // Tải dữ liệu sidebar phải: BXH EXP, Phim bàn luận nhiều, Phim đề xuất
    const fetchSidebarData = async () => {
        setLoadingSidebar(true);
        try {
            const [hlRes, homeRes] = await Promise.allSettled([
                getForumHighlights(),
                getHomeData()
            ]);

            if (hlRes.status === 'fulfilled' && hlRes.value) {
                setHighlights({
                    topUsers: hlRes.value.topUsers || [],
                    hotMovies: hlRes.value.hotMovies || []
                });
            }
            if (homeRes.status === 'fulfilled' && homeRes.value?.data?.items) {
                setRecommendedMovies(homeRes.value.data.items.slice(0, 6));
            }
        } catch (err) {
            console.error('Error loading forum sidebar:', err);
        } finally {
            setLoadingSidebar(false);
        }
    };

    useEffect(() => {
        fetchSidebarData();
    }, []);

    // Tải danh sách bài viết
    const fetchReviewsList = useCallback(async ({
        targetSort = sort,
        targetPage = page,
        targetMine = onlyMine,
        targetMovieSlug = filterMovie?.slug || ''
    } = {}) => {
        setLoading(true);
        try {
            const data = await getReviews({
                sort: targetSort,
                mine: targetMine,
                movie_slug: targetMovieSlug,
                page: targetPage,
                limit: 10
            });
            setReviews(data?.reviews || []);
            setTotalPages(data?.pagination?.totalPages || 1);
            setTotalReviews(data?.pagination?.total || 0);
        } catch (error) {
            console.error('Error loading reviews:', error);
        } finally {
            setLoading(false);
        }
    }, [sort, page, onlyMine, filterMovie]);

    useEffect(() => {
        fetchReviewsList({
            targetSort: sort,
            targetPage: page,
            targetMine: onlyMine,
            targetMovieSlug: filterMovie?.slug || ''
        });
    }, [fetchReviewsList, sort, page, onlyMine, filterMovie]);

    // Tự động cuộn & mở bình luận khi bấm từ thông báo (/dien-dan?post=<id>)
    useEffect(() => {
        if (loading || !targetPostParam || reviews.length === 0) return;
        const found = reviews.some((r) => Number(r.id) === Number(targetPostParam));
        if (!found) return;

        setHighlightedPostId(targetPostParam);
        if (shouldOpenCommentsParam) {
            setOpenComments((prev) => ({ ...prev, [targetPostParam]: true }));
        }
        const scrollTimer = setTimeout(() => {
            document.getElementById(`forum-post-${targetPostParam}`)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
            });
        }, 120);
        const clearTimer = setTimeout(() => setHighlightedPostId(null), 4000);
        return () => {
            clearTimeout(scrollTimer);
            clearTimeout(clearTimer);
        };
    }, [loading, reviews, targetPostParam, shouldOpenCommentsParam]);

    // Nạp lịch sử xem gần đây khi mở modal viết bài
    useEffect(() => {
        if (showModal && currentUser) {
            getWatchHistory().then(history => {
                if (Array.isArray(history)) {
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
                    setWatchHistoryMovies(Array.from(map.values()).slice(0, 8));
                }
            }).catch(() => {});
        }
    }, [showModal, currentUser]);

    const openComposerModal = ({ openFeeling = false } = {}) => {
        if (!currentUser) {
            showToast('Vui lòng đăng nhập để đăng bài lên cộng đồng!');
            setTimeout(() => navigate('/login'), 1000);
            return;
        }
        setShowFeelingPicker(openFeeling);
        setShowEmojiPicker(false);
        setShowModal(true);
    };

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

    const insertEmojiToContent = (emoji) => {
        const el = textareaRef.current;
        if (!el) {
            setContent(prev => prev + emoji);
            return;
        }
        const start = el.selectionStart ?? content.length;
        const end = el.selectionEnd ?? content.length;
        const nextVal = content.slice(0, start) + emoji + content.slice(end);
        setContent(nextVal);
        requestAnimationFrame(() => {
            el.focus();
            const pos = start + emoji.length;
            el.setSelectionRange(pos, pos);
        });
    };

    // Tự động giãn chiều cao ô nội dung theo độ dài văn bản
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        const maxH = 340;
        const nextH = Math.max(96, Math.min(el.scrollHeight, maxH));
        el.style.height = `${nextH}px`;
        el.style.overflowY = el.scrollHeight > maxH ? 'auto' : 'hidden';
    }, [content, showModal]);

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

    const handleDeleteReview = async (revId) => {
        if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này?')) return;
        try {
            await deleteReview(revId);
            setReviews(prev => prev.filter(r => r.id !== revId));
            setTotalReviews(prev => Math.max(prev - 1, 0));
            showToast('Đã xóa bài viết.');
            fetchSidebarData();
        } catch (err) {
            showToast(typeof err === 'string' ? err : 'Không thể xóa bài viết.');
        }
    };

    const handleSubmitReview = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!selectedMovie) {
            setFormError('Vui lòng chọn bộ phim bạn muốn chia sẻ.');
            return;
        }
        if (!content.trim()) {
            setFormError('Vui lòng nhập nội dung bài viết.');
            return;
        }

        const feelingText = selectedFeeling ? `${selectedFeeling.icon} ${selectedFeeling.label}` : null;

        setSubmitting(true);
        try {
            await createReview({
                movie_slug: selectedMovie.slug,
                movie_name: selectedMovie.name,
                movie_thumb: selectedMovie.thumb_url || selectedMovie.poster_url || '',
                rating,
                feeling: feelingText,
                content: content.trim(),
                is_spoil: isSpoil ? 1 : 0
            });

            setShowModal(false);
            setSelectedMovie(null);
            setSelectedFeeling(null);
            setContent('');
            setIsSpoil(false);
            setRating(10);
            setPage(1);
            showToast('Đã đăng bài lên cộng đồng! (+5 EXP 🎉)');

            // Đồng bộ lại EXP user + feed + sidebar + chuông thông báo (nếu lên cấp)
            getMe().then((u) => { if (u) setCurrentUser(u); }).catch(() => {});
            window.dispatchEvent(new Event('pvh:notifications-updated'));
            fetchReviewsList({ targetSort: sort, targetPage: 1, targetMine: onlyMine, targetMovieSlug: filterMovie?.slug || '' });
            fetchSidebarData();
        } catch (err) {
            setFormError(typeof err === 'string' ? err : 'Lỗi khi gửi bài viết.');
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

    const toggleCommentsPanel = (id) => {
        setOpenComments(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const handleCommentCountUpdate = (revId, nextCount) => {
        setReviews(prev => prev.map(r => (r.id === revId ? { ...r, comments_count: nextCount } : r)));
    };

    const userLevelInfo = currentUser ? calculateLevel(currentUser.exp || 0) : null;

    return (
        <div className="min-h-screen lg:min-h-0 lg:h-[calc(100vh-4rem)] bg-transparent text-white pt-20 pb-16 lg:pb-0 lg:fixed lg:inset-x-0 lg:top-16 lg:bottom-0 lg:pt-0 lg:overflow-hidden lg:flex lg:flex-col font-sans">
            <Helmet>
                <title>Cộng Đồng PhimVietHay — Diễn Đàn Phim Ảnh</title>
                <meta name="description" content="Cộng đồng PhimVietHay — nơi chia sẻ cảm nhận, đánh giá phim và thảo luận điện ảnh cùng mọi người." />
            </Helmet>

            {toastMsg && (
                <div className="fixed top-20 right-4 z-[220] bg-black/90 backdrop-blur-md border border-[var(--accent)] text-white px-5 py-3 rounded-xl shadow-2xl animate-fade-in flex items-center gap-2 text-sm font-bold">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-ping"></span>
                    {toastMsg}
                </div>
            )}

            {/* HEADER CỘNG ĐỒNG CỐ ĐỊNH TRÊN DESKTOP */}
            <div className="shrink-0 border-b border-white/10">
                <div className="container mx-auto px-3 sm:px-4 max-w-[1380px] flex items-center justify-center gap-3 py-3 sm:py-3.5">
                    <span className="text-lg sm:text-xl md:text-2xl font-black tracking-wider uppercase text-white">
                        CỘNG ĐỒNG
                    </span>
                    <div className="scale-90 sm:scale-100 pointer-events-none">
                        <Logo />
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-3 sm:px-4 max-w-[1380px] lg:flex-1 lg:min-h-0 flex flex-col">
                {/* BỐ CỤC 3 CỘT KIỂU FACEBOOK: CỘT TRÁI & PHẢI CỐ ĐỊNH, CHỈ CUỘN KHI TRỎ VÀO */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:items-stretch lg:flex-1 lg:min-h-0 pt-4">

                    {/* === CỘT TRÁI: THÔNG TIN CÁ NHÂN & BỘ LỌC FEED === */}
                    <aside className="hidden lg:block lg:col-span-3 lg:h-full lg:overflow-y-auto lg:overscroll-contain custom-scrollbar space-y-4 pb-6 pr-1">
                        {/* Card hồ sơ cá nhân */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
                            {currentUser ? (
                                <div>
                                    <div className="flex items-center gap-3 mb-3">
                                        <UserAvatar user={currentUser} className="w-12 h-12" />
                                        <div className="min-w-0 flex-1">
                                            <Link to="/ho-so" className="font-bold text-sm text-white hover:text-[var(--accent)] transition truncate block">
                                                {currentUser.fullname || currentUser.username}
                                            </Link>
                                            {(currentUser.role === 'admin' || currentUser.role === 'super_admin') ? (
                                                <span className="text-[10px] font-bold text-red-400">{getRoleLabel(currentUser.role)}</span>
                                            ) : (
                                                <span className="text-[11px] font-bold text-amber-400">
                                                    ⚡ Cấp {userLevelInfo.level} • {userLevelInfo.title}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Thanh tiến trình EXP */}
                                    <div className="bg-black/40 rounded-xl p-2.5 border border-white/5 mb-3">
                                        <div className="flex justify-between text-[11px] mb-1">
                                            <span className="text-gray-400 font-medium">Kinh nghiệm</span>
                                            <span className="text-amber-400 font-bold">{userLevelInfo.exp} EXP</span>
                                        </div>
                                        <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-[var(--accent)] to-amber-400 rounded-full transition-all duration-500"
                                                style={{ width: `${userLevelInfo.progressPercent}%` }}
                                            />
                                        </div>
                                        {userLevelInfo.nextMilestone && (
                                            <p className="text-[10px] text-gray-500 mt-1 text-right">
                                                Còn {userLevelInfo.nextMilestone.exp - userLevelInfo.exp} EXP lên Cấp {userLevelInfo.nextMilestone.level}
                                            </p>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => openComposerModal()}
                                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white text-xs font-bold shadow-md hover:opacity-95 transition flex items-center justify-center gap-2"
                                    >
                                        <FaUserEdit /> Đăng cảm nghĩ (+5 EXP)
                                    </button>
                                </div>
                            ) : (
                                <div className="text-center py-2">
                                    <p className="text-sm font-bold text-white mb-1">Tham gia Cộng Đồng</p>
                                    <p className="text-xs text-gray-400 mb-3 leading-relaxed">
                                        Đăng nhập để viết đánh giá, thả cảm xúc và tích lũy EXP mở khóa Khung Avatar!
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Link to="/login" className="py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold hover:opacity-90 transition">
                                            Đăng nhập
                                        </Link>
                                        <Link to="/register" className="py-2 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/15 transition">
                                            Đăng ký
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Menu Lọc Bảng Tin */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-2 shadow-xl backdrop-blur-sm">
                            <p className="px-3 pt-2 pb-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                Bảng tin cộng đồng
                            </p>
                            <nav className="space-y-1">
                                <button
                                    onClick={() => { setSort('latest'); setOnlyMine(false); setPage(1); }}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                                        sort === 'latest' && !onlyMine
                                            ? 'bg-[var(--accent)]/15 text-white border border-[var(--accent)]/40'
                                            : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FaFire className="text-orange-400 text-sm" /> Mới nhất
                                </button>
                                <button
                                    onClick={() => { setSort('top_rated'); setOnlyMine(false); setPage(1); }}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                                        sort === 'top_rated' && !onlyMine
                                            ? 'bg-[var(--accent)]/15 text-white border border-[var(--accent)]/40'
                                            : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FaStar className="text-yellow-400 text-sm" /> Đánh giá cao
                                </button>
                                <button
                                    onClick={() => { setSort('most_liked'); setOnlyMine(false); setPage(1); }}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                                        sort === 'most_liked' && !onlyMine
                                            ? 'bg-[var(--accent)]/15 text-white border border-[var(--accent)]/40'
                                            : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FaHeart className="text-red-500 text-sm" /> Sôi nổi nhất
                                </button>
                                {currentUser && (
                                    <button
                                        onClick={() => { setOnlyMine(true); setPage(1); }}
                                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                                            onlyMine
                                                ? 'bg-[var(--accent)]/15 text-white border border-[var(--accent)]/40'
                                                : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                        }`}
                                    >
                                        <FaUserEdit className="text-blue-400 text-sm" /> Bài viết của tôi
                                    </button>
                                )}
                            </nav>
                        </div>

                        {/* Lối tắt tiện ích */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-2 shadow-xl backdrop-blur-sm">
                            <p className="px-3 pt-2 pb-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                Lối tắt nhanh
                            </p>
                            <div className="space-y-1">
                                <Link to="/tu-phim" className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:bg-white/5 hover:text-white transition">
                                    <FaBookmark className="text-pink-400" /> Tủ phim của bạn
                                </Link>
                                <Link to="/lich-su" className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:bg-white/5 hover:text-white transition">
                                    <FaHistory className="text-cyan-400" /> Lịch sử đã xem
                                </Link>
                                <Link to="/watch-party" className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:bg-white/5 hover:text-white transition">
                                    <FaVideo className="text-purple-400" /> Rạp Phim Online
                                </Link>
                            </div>
                        </div>
                    </aside>

                    {/* === CỘT GIỮA: BẢNG TIN CHÍNH (FACEBOOK FEED) === */}
                    <section ref={mainFeedRef} aria-label="Bảng tin diễn đàn" className="lg:col-span-6 min-w-0 lg:h-full lg:overflow-y-auto lg:overscroll-contain custom-scrollbar space-y-5 pb-10 lg:pr-1">
                        {/* Bộ lọc nhanh trên Mobile */}
                        <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                            <button
                                onClick={() => { setSort('latest'); setOnlyMine(false); setPage(1); }}
                                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${sort === 'latest' && !onlyMine ? 'bg-[var(--accent)] text-white' : 'bg-white/5 text-gray-300 border border-white/10'}`}
                            >
                                🔥 Mới nhất
                            </button>
                            <button
                                onClick={() => { setSort('top_rated'); setOnlyMine(false); setPage(1); }}
                                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${sort === 'top_rated' && !onlyMine ? 'bg-[var(--accent)] text-white' : 'bg-white/5 text-gray-300 border border-white/10'}`}
                            >
                                ⭐ Đánh giá cao
                            </button>
                            <button
                                onClick={() => { setSort('most_liked'); setOnlyMine(false); setPage(1); }}
                                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${sort === 'most_liked' && !onlyMine ? 'bg-[var(--accent)] text-white' : 'bg-white/5 text-gray-300 border border-white/10'}`}
                            >
                                ❤️ Sôi nổi
                            </button>
                            {currentUser && (
                                <button
                                    onClick={() => { setOnlyMine(true); setPage(1); }}
                                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${onlyMine ? 'bg-[var(--accent)] text-white' : 'bg-white/5 text-gray-300 border border-white/10'}`}
                                >
                                    📝 Bài của tôi
                                </button>
                            )}
                        </div>

                        {/* HỘP ĐĂNG BÀI KIỂU FACEBOOK (COMPOSER BAR) */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
                            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                                <UserAvatar user={currentUser} className="w-10 h-10" />
                                <button
                                    onClick={() => openComposerModal()}
                                    className="flex-1 text-left bg-white/5 hover:bg-white/10 border border-white/10 rounded-full px-4 py-2.5 text-xs sm:text-sm text-gray-400 hover:text-gray-200 transition"
                                >
                                    {currentUser
                                        ? `${currentUser.fullname || currentUser.username} ơi, bạn vừa xem phim gì? Chia sẻ ngay...`
                                        : 'Bạn vừa xem phim gì? Đăng nhập để chia sẻ cảm nghĩ...'}
                                </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-3">
                                <button
                                    onClick={() => openComposerModal()}
                                    className="flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-1 rounded-xl hover:bg-white/5 text-[11px] sm:text-xs font-bold text-gray-300 hover:text-white transition whitespace-nowrap"
                                >
                                    <FaFilm className="text-red-400 text-sm shrink-0" /> Chọn phim
                                </button>
                                <button
                                    onClick={() => openComposerModal()}
                                    className="flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-1 rounded-xl hover:bg-white/5 text-[11px] sm:text-xs font-bold text-gray-300 hover:text-white transition whitespace-nowrap"
                                >
                                    <FaStar className="text-yellow-400 text-sm shrink-0" /> Chấm điểm
                                </button>
                                <button
                                    onClick={() => openComposerModal({ openFeeling: true })}
                                    className="flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-1 rounded-xl hover:bg-white/5 text-[11px] sm:text-xs font-bold text-gray-300 hover:text-white transition whitespace-nowrap"
                                >
                                    <FaSmile className="text-amber-400 text-sm shrink-0" /> Cảm xúc
                                </button>
                            </div>
                        </div>

                        {/* Thanh thông báo đang lọc theo 1 bộ phim cụ thể */}
                        {filterMovie && (
                            <div className="flex items-center justify-between gap-3 bg-[var(--accent)]/15 border border-[var(--accent)]/40 rounded-xl px-4 py-2.5 text-xs">
                                <span>
                                    Đang xem các bài đánh giá phim: <strong className="text-white">{filterMovie.name}</strong> ({totalReviews} bài)
                                </span>
                                <button
                                    onClick={() => { setFilterMovie(null); setPage(1); }}
                                    className="text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1"
                                >
                                    <FaTimes size={10} /> Bỏ lọc
                                </button>
                            </div>
                        )}

                        {/* DANH SÁCH BÀI VIẾT TRÊN FEED */}
                        {loading ? (
                            <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-500">
                                <FaSpinner className="animate-spin text-3xl text-[var(--accent)]" />
                                <p className="text-xs">Đang tải bảng tin cộng đồng...</p>
                            </div>
                        ) : reviews.length === 0 ? (
                            <div className="py-16 text-center bg-black/50 backdrop-blur-sm border border-white/10 rounded-2xl p-8">
                                <FaLayerGroup className="text-4xl text-gray-600 mx-auto mb-3" />
                                <h3 className="text-base font-bold text-gray-200 mb-1">Chưa có bài viết nào</h3>
                                <p className="text-xs text-gray-500 mb-5">
                                    Hãy là người đầu tiên chia sẻ cảm nhận về bộ phim yêu thích!
                                </p>
                                <button
                                    onClick={() => openComposerModal()}
                                    className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold hover:opacity-90 transition"
                                >
                                    Viết cảm nghĩ đầu tiên
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {reviews.map((rev) => {
                                    const isRevealed = revealedSpoilers.has(rev.id);
                                    const authorLevel = calculateLevel(rev.exp || 0);
                                    const isCommentsOpen = Boolean(openComments[rev.id]);

                                    return (
                                        <article
                                            id={`forum-post-${rev.id}`}
                                            key={rev.id}
                                            className={`bg-black/50 rounded-2xl p-4 sm:p-5 shadow-xl backdrop-blur-sm transition hover:border-white/20 border ${
                                                Number(highlightedPostId) === Number(rev.id)
                                                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/60'
                                                    : 'border-white/10'
                                            }`}
                                        >
                                            {/* HEADER BÀI VIẾT KIỂU FACEBOOK */}
                                            <div className="flex items-start justify-between gap-3 mb-3">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    <Link
                                                        to={`/nguoi-dung/${encodeURIComponent(rev.username)}`}
                                                        className="shrink-0 mt-0.5 hover:opacity-90 transition"
                                                        title={`Xem hồ sơ của ${rev.fullname || rev.username}`}
                                                    >
                                                        <UserAvatar user={rev} className="w-10 h-10" />
                                                    </Link>
                                                    <div className="min-w-0">
                                                        <div className="text-sm leading-snug flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                                            <Link
                                                                to={`/nguoi-dung/${encodeURIComponent(rev.username)}`}
                                                                className="font-bold text-white hover:text-[var(--accent)] hover:underline transition"
                                                            >
                                                                {rev.fullname || rev.username}
                                                            </Link>
                                                            {rev.feeling && (
                                                                <span className="text-gray-300 text-xs font-normal">
                                                                    đang cảm thấy <strong className="text-amber-300 font-semibold">{rev.feeling}</strong>
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2 flex-wrap mt-1">
                                                            {rev.role === 'admin' || rev.role === 'super_admin' ? (
                                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600/20 text-red-400 border border-red-500/30">
                                                                    {getRoleLabel(rev.role)}
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                                    Cấp {authorLevel.level} • {authorLevel.title}
                                                                </span>
                                                            )}
                                                            {Boolean(rev.is_verified_watcher) && (
                                                                <span className="flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
                                                                    <FaCheckCircle className="text-[9px]" /> Đã xem phim
                                                                </span>
                                                            )}
                                                            <span className="text-[11px] text-gray-500">· {timeAgo(rev.created_at)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* ĐIỂM SỐ & NÚT XÓA */}
                                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 font-black text-xs">
                                                        <FaStar className="text-[10px]" />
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

                                            {/* NỘI DUNG CẢM NGHĨ (Nếu bài cũ có title thì hiện nhẹ ở trên, bài mới chỉ có content) */}
                                            {Boolean(rev.is_spoil) && !isRevealed ? (
                                                <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-3.5 my-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                                                    <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                                                        <FaExclamationTriangle />
                                                        <span>Bài viết có tiết lộ nội dung (Spoiler)</span>
                                                    </div>
                                                    <button
                                                        onClick={() => toggleSpoiler(rev.id)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition"
                                                    >
                                                        <FaEye size={12} /> Bấm để xem
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="text-gray-200 text-sm leading-relaxed whitespace-pre-line mb-3.5">
                                                    {rev.title && rev.title.trim() ? (
                                                        <p className="font-bold text-white mb-1">{rev.title}</p>
                                                    ) : null}
                                                    {rev.content}
                                                </div>
                                            )}

                                            {/* THẺ PHIM ĐÍNH KÈM */}
                                            <Link
                                                to={`/phim/${rev.movie_slug}`}
                                                className="flex items-center gap-3 p-2.5 rounded-xl bg-black/40 hover:bg-white/5 border border-white/10 transition mb-3 group/film"
                                            >
                                                {rev.movie_thumb ? (
                                                    <img
                                                        src={rev.movie_thumb}
                                                        alt={rev.movie_name}
                                                        className="w-10 h-14 rounded-lg object-cover flex-shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-10 h-14 rounded-lg bg-gray-800 flex items-center justify-center text-gray-500 flex-shrink-0">
                                                        <FaFilm size={14} />
                                                    </div>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Phim được nhắc đến</div>
                                                    <div className="text-sm font-bold text-white group-hover/film:text-[var(--accent)] transition truncate">
                                                        {rev.movie_name}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500">Bấm để xem thông tin & phát phim →</div>
                                                </div>
                                            </Link>

                                            {/* THANH HÀNH ĐỘNG KIỂU FACEBOOK: THÍCH / BÌNH LUẬN / XEM PHIM */}
                                            <div className="grid grid-cols-3 gap-1 border-t border-white/10 pt-2 text-xs font-bold text-gray-400">
                                                <button
                                                    onClick={() => handleToggleLike(rev.id)}
                                                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl transition ${
                                                        rev.is_liked
                                                            ? 'text-red-500 bg-red-500/10'
                                                            : 'hover:text-white hover:bg-white/5'
                                                    }`}
                                                >
                                                    {rev.is_liked ? <FaHeart className="text-red-500" /> : <FaRegHeart />}
                                                    <span>Thích {rev.likes_count > 0 ? `(${rev.likes_count})` : ''}</span>
                                                </button>

                                                <button
                                                    onClick={() => toggleCommentsPanel(rev.id)}
                                                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl transition ${
                                                        isCommentsOpen
                                                            ? 'text-blue-400 bg-blue-500/10'
                                                            : 'hover:text-white hover:bg-white/5'
                                                    }`}
                                                >
                                                    <FaRegCommentDots />
                                                    <span>Bình luận {Number(rev.comments_count) > 0 ? `(${rev.comments_count})` : ''}</span>
                                                </button>

                                                <Link
                                                    to={`/phim/${rev.movie_slug}#episodes-section`}
                                                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl hover:text-white hover:bg-white/5 transition"
                                                >
                                                    <FaFilm className="text-[var(--accent)]" />
                                                    <span>Xem phim</span>
                                                </Link>
                                            </div>

                                            {/* KHUNG BÌNH LUẬN TÁI SỬ DỤNG TRỰC TIẾP TỪ HỆ THỐNG BÌNH LUẬN CÓ SẴN */}
                                            {isCommentsOpen && (
                                                <div className="mt-3 pt-2 border-t border-white/10 animate-fade-in">
                                                    <CommentSection
                                                        movieSlug={`forum-review-${rev.id}`}
                                                        compact={true}
                                                        onCountChange={(count) => handleCommentCountUpdate(rev.id, count)}
                                                    />
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        )}

                        {/* PHÂN TRANG */}
                        {totalPages > 1 && (
                            <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                                    <button
                                        key={p}
                                        onClick={() => {
                                            setPage(p);
                                            if (window.innerWidth >= 1024) {
                                                mainFeedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                                            } else {
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }
                                        }}
                                        className={`w-9 h-9 rounded-xl text-xs font-bold transition ${
                                            page === p
                                                ? 'bg-[var(--accent)] text-white shadow-lg'
                                                : 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10'
                                        }`}
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* === CỘT PHẢI: TOP BXH EXP + PHIM BÀN LUẬN + PHIM ĐỀ XUẤT === */}
                    <aside className="lg:col-span-3 min-w-0 lg:h-full lg:overflow-y-auto lg:overscroll-contain custom-scrollbar space-y-4 pb-8 lg:pr-1">
                        {/* 1. BẢNG XẾP HẠNG MỌT PHIM (TOP EXP) */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
                            <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2 mb-3">
                                <FaTrophy /> Top BXH Mọt Phim
                            </h3>
                            {loadingSidebar ? (
                                <div className="space-y-2.5 animate-pulse">
                                    {[1, 2, 3].map(i => <div key={i} className="h-10 bg-white/5 rounded-xl" />)}
                                </div>
                            ) : highlights.topUsers.length === 0 ? (
                                <p className="text-xs text-gray-500">Chưa có dữ liệu xếp hạng.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {highlights.topUsers.map((u, idx) => {
                                        const lvl = calculateLevel(u.exp || 0);
                                        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                                        return (
                                            <Link
                                                key={u.id}
                                                to={`/nguoi-dung/${encodeURIComponent(u.username)}`}
                                                className="flex items-center gap-2.5 p-2 rounded-xl bg-black/30 hover:bg-white/5 border border-white/5 hover:border-amber-500/30 transition group"
                                            >
                                                <span className="w-5 text-center text-xs font-black flex-shrink-0">{medal}</span>
                                                <UserAvatar user={u} className="w-9 h-9" fontSize="text-xs" />
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-bold text-white group-hover:text-amber-300 transition truncate">{u.fullname || u.username}</div>
                                                    <div className="text-[10px] text-amber-400/90 font-semibold">
                                                        Cấp {lvl.level} • {u.exp || 0} EXP
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* 2. PHIM ĐANG ĐƯỢC BÀN LUẬN NHIỀU */}
                        {highlights.hotMovies.length > 0 && (
                            <div className="bg-black/50 border border-white/10 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
                                <h3 className="text-xs font-black uppercase tracking-wider text-orange-400 flex items-center gap-2 mb-3">
                                    <FaFire /> Phim Bàn Luận Nhiều
                                </h3>
                                <div className="space-y-2">
                                    {highlights.hotMovies.map((m) => (
                                        <button
                                            key={m.movie_slug}
                                            onClick={() => {
                                                setFilterMovie({ slug: m.movie_slug, name: m.movie_name });
                                                setOnlyMine(false);
                                                setPage(1);
                                            }}
                                            className={`w-full text-left flex items-center gap-2.5 p-2 rounded-xl transition border ${
                                                filterMovie?.slug === m.movie_slug
                                                    ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40'
                                                    : 'bg-black/30 hover:bg-white/5 border-white/5'
                                            }`}
                                        >
                                            {m.movie_thumb ? (
                                                <img src={m.movie_thumb} alt={m.movie_name} className="w-9 h-12 rounded-lg object-cover flex-shrink-0" />
                                            ) : (
                                                <div className="w-9 h-12 rounded-lg bg-gray-800 flex items-center justify-center text-gray-500 flex-shrink-0">
                                                    <FaFilm size={12} />
                                                </div>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <div className="text-xs font-bold text-white truncate">{m.movie_name}</div>
                                                <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
                                                    <span>{m.review_count} bài viết</span>
                                                    <span className="text-yellow-400 font-bold flex items-center gap-0.5">
                                                        <FaStar size={9} /> {m.avg_rating}
                                                    </span>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 3. PHIM ĐỀ XUẤT — Tái sử dụng thiết kế banner + lưới 2 cột MovieCard */}
                        <div className="bg-black/50 backdrop-blur-sm rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
                            {(() => {
                                const theme = SECTION_THEMES['phim-le'] || SECTION_THEMES['default'];
                                const bannerBg = recommendedMovies[0]?.poster_url || recommendedMovies[0]?.thumb_url || '';
                                return (
                                    <div
                                        onClick={() => navigate('/danh-sach/phim-moi')}
                                        role="button"
                                        aria-label="Xem tất cả phim đề xuất"
                                        className="relative h-[145px] overflow-hidden cursor-pointer group/banner bg-black/60"
                                    >
                                        {bannerBg && (
                                            <div
                                                className="absolute inset-0 bg-cover bg-center transition-all duration-1000 group-hover/banner:scale-110 opacity-80 group-hover/banner:opacity-100"
                                                style={{ backgroundImage: `url(${bannerBg})` }}
                                            />
                                        )}
                                        <div className={`absolute inset-0 bg-gradient-to-b ${theme.gradient} opacity-80 group-hover/banner:opacity-60 transition-opacity duration-500`} />
                                        <div className={`absolute top-0 left-0 w-full h-1 ${theme.borderTop}`} />
                                        <div className="absolute inset-0 p-4 flex flex-col z-10">
                                            <div className={`text-2xl mb-2 ${theme.accent} drop-shadow-md`}>{theme.icon}</div>
                                            <h3 className="text-[20px] font-black text-white leading-none uppercase drop-shadow-xl">Phim Đề Xuất</h3>
                                            <p className="text-xs text-gray-200 font-medium opacity-90 mt-1.5 line-clamp-1">{theme.desc}</p>
                                            <div className="pt-2.5 mt-auto border-t border-white/10 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
                                                Xem tất cả
                                                <span className={`w-6 h-6 rounded-full border border-white/40 flex items-center justify-center bg-white/10 ${theme.badgeBg} transition-colors`}>
                                                    <FaArrowRight size={8} />
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                            <div className="p-3 bg-black/20">
                                {loadingSidebar ? (
                                    <div className="grid grid-cols-2 gap-3 animate-pulse">
                                        {[1, 2, 3, 4].map(i => <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl" />)}
                                    </div>
                                ) : recommendedMovies.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-3">
                                        {recommendedMovies.slice(0, 6).map((m) => (
                                            <MovieCard key={m.slug} movie={m} />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-500 text-center py-4">Đang cập nhật phim đề xuất...</p>
                                )}
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            {/* MODAL ĐĂNG BÀI KIỂU FACEBOOK (KHÔNG TIÊU ĐỀ, CÓ CHỌN CẢM XÚC & ICON) */}
            {showModal && (
                <div
                    onClick={() => { setShowModal(false); setFormError(''); }}
                    className="fixed inset-0 z-[210] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in overscroll-contain"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-[var(--surface,#141a26)] border border-white/15 rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[90dvh] shadow-2xl relative flex flex-col overflow-hidden"
                    >
                        <div className="flex items-center justify-between border-b border-white/10 px-5 sm:px-6 pt-5 pb-3 shrink-0">
                            <h2 className="text-base sm:text-lg font-extrabold text-white">Tạo bài viết cộng đồng</h2>
                            <button
                                type="button"
                                onClick={() => { setShowModal(false); setFormError(''); }}
                                className="text-gray-400 hover:text-white p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar px-5 sm:px-6 py-4">
                        {/* Preview tác giả + cảm xúc giống Facebook */}
                        {currentUser && (
                            <div className="flex items-center gap-3 mb-4">
                                <UserAvatar user={currentUser} className="w-10 h-10" />
                                <div className="text-sm">
                                    <span className="font-bold text-white">{currentUser.fullname || currentUser.username}</span>
                                    {selectedFeeling && (
                                        <span className="text-gray-300 text-xs ml-1.5">
                                            đang cảm thấy <strong className="text-amber-300">{selectedFeeling.icon} {selectedFeeling.label}</strong>
                                        </span>
                                    )}
                                    <div className="text-[11px] text-gray-400">Công khai trên Cộng đồng PhimVietHay (+5 EXP)</div>
                                </div>
                            </div>
                        )}

                        {formError && (
                            <div className="mb-4 p-3 rounded-xl bg-red-600/15 border border-red-600/30 text-red-400 text-xs font-bold">
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmitReview} className="space-y-4">
                            {/* 1. CHỌN PHIM */}
                            <div>
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                                    1. Bộ phim bạn muốn nhắc đến *
                                </label>
                                {selectedMovie ? (
                                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/15">
                                        <div className="flex items-center gap-3 min-w-0">
                                            {selectedMovie.thumb_url && (
                                                <img src={selectedMovie.thumb_url} alt="" className="w-9 h-12 rounded-lg object-cover" />
                                            )}
                                            <div className="min-w-0">
                                                <div className="font-bold text-xs sm:text-sm text-white truncate">{selectedMovie.name}</div>
                                                <div className="text-[10px] text-gray-400 truncate">/{selectedMovie.slug}</div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMovie(null)}
                                            className="text-xs font-bold text-red-400 hover:text-red-300 px-2.5 py-1 rounded-lg hover:bg-white/5 transition flex-shrink-0"
                                        >
                                            Đổi phim
                                        </button>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="relative mb-2">
                                            <input
                                                type="text"
                                                value={movieSearchQuery}
                                                onChange={(e) => handleMovieSearchInput(e.target.value)}
                                                placeholder="Tìm tên phim (VD: One Piece, Mai, Gia Nghiệp)..."
                                                className="w-full bg-black/40 border border-white/10 rounded-xl pl-3 pr-9 py-2.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[var(--accent)]"
                                            />
                                            {searchingMovie ? (
                                                <FaSpinner className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs" />
                                            ) : (
                                                <FaSearch className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs" />
                                            )}
                                        </div>

                                        {movieSearchResults.length > 0 && (
                                            <div className="mb-2 space-y-1 bg-black/50 p-2 rounded-xl border border-white/10 max-h-36 overflow-y-auto custom-scrollbar">
                                                {movieSearchResults.map((m) => (
                                                    <div
                                                        key={m.slug}
                                                        onClick={() => { setSelectedMovie(m); setMovieSearchResults([]); setMovieSearchQuery(''); }}
                                                        className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/10 cursor-pointer transition text-xs"
                                                    >
                                                        {m.thumb_url && <img src={m.thumb_url} alt="" className="w-6 h-8 rounded object-cover" />}
                                                        <span className="font-bold text-white truncate">{m.name}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {watchHistoryMovies.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                                {watchHistoryMovies.map((m) => (
                                                    <button
                                                        key={m.slug}
                                                        type="button"
                                                        onClick={() => setSelectedMovie(m)}
                                                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-gray-300 hover:text-white transition flex items-center gap-1 truncate max-w-[180px]"
                                                    >
                                                        <FaCheckCircle className="text-[9px] text-green-400 flex-shrink-0" />
                                                        <span className="truncate">{m.name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* 2. CHẤM ĐIỂM + CẢM XÚC */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="bg-black/30 p-3 rounded-xl border border-white/10">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-bold text-gray-400 uppercase">Chấm điểm</span>
                                        <span className="text-xs font-black text-yellow-400 flex items-center gap-1">
                                            <FaStar /> {rating}/10
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-5 gap-1">
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
                                            <button
                                                key={star}
                                                type="button"
                                                onClick={() => setRating(star)}
                                                className={`py-1 rounded-lg font-bold text-xs transition ${
                                                    rating >= star
                                                        ? 'bg-yellow-500 text-black'
                                                        : 'bg-white/5 text-gray-500 hover:bg-white/10'
                                                }`}
                                            >
                                                {star}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-black/30 p-3 rounded-xl border border-white/10">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-bold text-gray-400 uppercase">Cảm thấy thế nào?</span>
                                        {selectedFeeling && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedFeeling(null)}
                                                className="text-[10px] text-gray-400 hover:text-white"
                                            >
                                                Xóa
                                            </button>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowFeelingPicker(!showFeelingPicker)}
                                        className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-left flex items-center justify-between transition"
                                    >
                                        <span>
                                            {selectedFeeling ? `${selectedFeeling.icon} ${selectedFeeling.label}` : '😊 Chọn cảm xúc của bạn...'}
                                        </span>
                                        <span className="text-[10px] text-gray-400">{showFeelingPicker ? '▲' : '▼'}</span>
                                    </button>
                                </div>
                            </div>

                            {showFeelingPicker && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-black/40 p-2.5 rounded-xl border border-white/10 animate-fade-in">
                                    {FEELINGS.map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => { setSelectedFeeling(f); setShowFeelingPicker(false); }}
                                            className={`px-2.5 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-1.5 transition ${
                                                selectedFeeling?.id === f.id
                                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                                    : 'bg-white/5 hover:bg-white/10 text-gray-300'
                                            }`}
                                        >
                                            <span>{f.icon}</span>
                                            <span className="truncate">{f.label}</span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* 3. Ô NỘI DUNG TỰ GIÃN + ICON TRỰC TIẾP BÊN TRONG */}
                            <div className="bg-black/40 border border-white/10 focus-within:border-[var(--accent)] rounded-2xl p-3 transition">
                                <textarea
                                    ref={textareaRef}
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    rows={3}
                                    placeholder="Bạn thấy bộ phim này thế nào? Chia sẻ tự nhiên như viết status... *"
                                    className="w-full bg-transparent text-sm text-white placeholder-gray-500 outline-none resize-none leading-relaxed overflow-hidden"
                                />
                                <div className="flex items-center justify-end pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                        title="Chọn biểu tượng"
                                        aria-label="Chọn biểu tượng"
                                        className={`p-1.5 rounded-full transition ${
                                            showEmojiPicker
                                                ? 'bg-amber-500/20 text-amber-300'
                                                : 'text-gray-400 hover:text-amber-300 hover:bg-white/10'
                                        }`}
                                    >
                                        <FaSmile size={18} />
                                    </button>
                                </div>
                                {showEmojiPicker && (
                                    <div className="mt-2 pt-2 border-t border-white/10 grid grid-cols-8 gap-1 animate-fade-in">
                                        {QUICK_EMOJIS.map((em, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => insertEmojiToContent(em)}
                                                className="text-lg hover:bg-white/10 rounded-lg py-1 transition active:scale-90"
                                            >
                                                {em}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* SPOILER CHECKBOX */}
                            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                                <input
                                    type="checkbox"
                                    id="spoil-check"
                                    checked={isSpoil}
                                    onChange={(e) => setIsSpoil(e.target.checked)}
                                    className="accent-amber-500 rounded cursor-pointer"
                                />
                                <label htmlFor="spoil-check" className="text-xs text-amber-200 cursor-pointer select-none">
                                    Bài viết có tiết lộ nội dung (Spoiler) - Tự động làm mờ để bảo vệ người chưa xem.
                                </label>
                            </div>

                            {/* SUBMIT */}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white text-sm font-bold shadow-lg hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {submitting ? <FaSpinner className="animate-spin" /> : 'Đăng Bài Lên Cộng Đồng'}
                            </button>
                        </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Forum;
