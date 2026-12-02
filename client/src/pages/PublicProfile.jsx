import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaCrown, FaCalendarAlt, FaLayerGroup, FaCommentDots, FaLock,
    FaShareAlt, FaCheck, FaUserEdit, FaStar, FaHeart, FaRegCommentDots,
    FaFilm, FaEye, FaExclamationTriangle, FaCheckCircle, FaArrowRight,
    FaArrowLeft, FaSpinner
} from 'react-icons/fa';
import UserAvatar from '../components/common/UserAvatar';
import MovieCard from '../components/movies/MovieCard';
import { getPublicProfile, getCurrentUser } from '../services/authService';
import { getPublicUserPlaylists, getPublicPlaylistMovies } from '../services/playlistService';
import { getReviews } from '../services/reviewService';
import { calculateLevel } from '../utils/levelUtils';
import { getRoleLabel } from '../utils/roleLabel';

function formatJoinDate(dateStr) {
    if (!dateStr) return 'Thành viên PhimVietHay';
    try {
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return 'Thành viên PhimVietHay';
        return `Tham gia ${d.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}`;
    } catch {
        return 'Thành viên PhimVietHay';
    }
}

function formatShortDate(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('vi-VN');
    } catch {
        return '';
    }
}

function mapPlaylistMovieToCard(m) {
    return {
        _id: m.id,
        slug: m.movie_slug,
        name: m.movie_name,
        thumb_url: m.movie_thumb,
        quality: m.movie_quality || 'HD',
        year: m.movie_year || '2024',
        episode_current: m.episode_current || null,
        refreshEpisode: true,
        vote_average: m.vote_average ? parseFloat(m.vote_average) : 0,
        origin_name: 'Đã lưu',
    };
}

export default function PublicProfile() {
    const { username } = useParams();
    const currentUser = getCurrentUser();

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    const [activeTab, setActiveTab] = useState('playlists'); // 'playlists' | 'reviews'
    const [copied, setCopied] = useState(false);

    // Public Playlists state
    const [playlists, setPlaylists] = useState([]);
    const [loadingPlaylists, setLoadingPlaylists] = useState(false);
    const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
    const [playlistMovies, setPlaylistMovies] = useState([]);
    const [loadingMovies, setLoadingMovies] = useState(false);

    // Public Reviews state
    const [reviews, setReviews] = useState([]);
    const [reviewPage, setReviewPage] = useState(1);
    const [reviewPagination, setReviewPagination] = useState({ total: 0, page: 1, totalPages: 1 });
    const [loadingReviews, setLoadingReviews] = useState(false);
    const [revealedSpoilers, setRevealedSpoilers] = useState(() => new Set());

    const loadPlaylistMovies = useCallback(async (playlistId) => {
        if (!playlistId) {
            setPlaylistMovies([]);
            return;
        }
        setLoadingMovies(true);
        try {
            const data = await getPublicPlaylistMovies(playlistId);
            setPlaylistMovies((data?.movies || []).map(mapPlaylistMovieToCard));
        } catch {
            setPlaylistMovies([]);
        } finally {
            setLoadingMovies(false);
        }
    }, []);

    const loadUserReviews = useCallback(async (userId, page = 1) => {
        if (!userId) return;
        setLoadingReviews(true);
        try {
            const data = await getReviews({ user_id: userId, page, limit: 10 });
            setReviews(data?.reviews || []);
            setReviewPagination(data?.pagination || { total: 0, page: 1, totalPages: 1 });
        } catch {
            setReviews([]);
        } finally {
            setLoadingReviews(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setNotFound(false);
        setProfile(null);
        setPlaylists([]);
        setSelectedPlaylistId(null);
        setPlaylistMovies([]);
        setReviews([]);
        setReviewPage(1);
        setActiveTab('playlists');

        getPublicProfile(username)
            .then(async (data) => {
                if (cancelled) return;
                setProfile(data);

                if (!data?.is_public) return;

                setLoadingPlaylists(true);
                const [pls] = await Promise.all([
                    getPublicUserPlaylists(data.id),
                    loadUserReviews(data.id, 1),
                ]);

                if (cancelled) return;
                const list = Array.isArray(pls) ? pls : [];
                setPlaylists(list);
                setLoadingPlaylists(false);

                if (list.length > 0) {
                    setSelectedPlaylistId(list[0].id);
                    loadPlaylistMovies(list[0].id);
                } else {
                    // Nếu chưa có playlist công khai, ưu tiên mở tab bài viết nếu user đã có bài viết
                    if ((data.stats?.reviewCount || 0) > 0) {
                        setActiveTab('reviews');
                    }
                }
            })
            .catch(() => {
                if (!cancelled) setNotFound(true);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [username, loadPlaylistMovies, loadUserReviews]);

    const handleSelectPlaylist = (playlistId) => {
        setSelectedPlaylistId(playlistId);
        loadPlaylistMovies(playlistId);
    };

    const handleShare = async () => {
        const shareUrl = window.location.href;
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    const toggleSpoiler = (id) => {
        setRevealedSpoilers((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--bg-body)] pt-24 pb-16">
                <div className="container mx-auto px-4 md:px-10 max-w-6xl animate-pulse space-y-6">
                    <div className="h-56 md:h-72 rounded-3xl bg-white/5 border border-white/10" />
                    <div className="flex items-center gap-4 -mt-12 px-6">
                        <div className="w-24 h-24 rounded-full bg-white/10 border-4 border-[var(--bg-body)]" />
                        <div className="space-y-2 pt-8">
                            <div className="h-6 w-48 bg-white/10 rounded" />
                            <div className="h-4 w-32 bg-white/5 rounded" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="h-48 rounded-2xl bg-white/5" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (notFound || !profile) {
        return (
            <div className="min-h-screen bg-[var(--bg-body)] text-white flex items-center justify-center px-4 pt-20">
                <Helmet>
                    <title>Không tìm thấy thành viên | PhimVietHay</title>
                    <meta name="robots" content="noindex" />
                </Helmet>
                <div className="max-w-md w-full text-center bg-black/50 border border-white/10 rounded-3xl p-8 backdrop-blur-md shadow-2xl">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400">
                        <FaFilm size={26} />
                    </div>
                    <h1 className="text-xl font-black mb-2">Không tìm thấy thành viên</h1>
                    <p className="text-sm text-gray-400 mb-6">
                        Tài khoản <span className="text-white font-semibold">@{username}</span> không tồn tại hoặc đã bị xóa.
                    </p>
                    <div className="flex items-center justify-center gap-3">
                        <Link
                            to="/dien-dan"
                            className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold hover:brightness-110 transition inline-flex items-center gap-2"
                        >
                            <FaArrowLeft size={11} /> Về Diễn đàn
                        </Link>
                        <Link
                            to="/"
                            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition"
                        >
                            Trang chủ
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    if (!profile.is_public) {
        return (
            <div className="min-h-screen bg-[var(--bg-body)] text-white flex items-center justify-center px-4 pt-20 pb-16">
                <Helmet>
                    <title>@{profile.username} — Hồ sơ riêng tư | PhimVietHay</title>
                    <meta name="robots" content="noindex" />
                </Helmet>
                <div className="max-w-md w-full text-center bg-black/55 border border-white/10 rounded-3xl p-8 backdrop-blur-md shadow-2xl">
                    <div className="flex justify-center mb-4">
                        <UserAvatar user={profile} className="w-20 h-20" fontSize="text-2xl" />
                    </div>
                    <h1 className="text-lg font-black text-white">@{profile.username}</h1>
                    <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xs font-semibold">
                        <FaLock className="text-amber-400" /> Hồ sơ này đang ở chế độ riêng tư
                    </div>
                    <p className="text-xs text-gray-400 mt-4 leading-relaxed">
                        Thành viên này đã ẩn thông tin hồ sơ và bộ sưu tập công khai.
                    </p>
                    <div className="mt-6 flex items-center justify-center gap-3">
                        <Link
                            to="/dien-dan"
                            className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold hover:brightness-110 transition"
                        >
                            Về Diễn đàn
                        </Link>
                        {currentUser?.id === profile.id && (
                            <Link
                                to="/ho-so"
                                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition"
                            >
                                Cài đặt hồ sơ
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const levelInfo = calculateLevel(profile.exp || 0);
    const displayName = profile.fullname || profile.username;
    const isOwner = Boolean(currentUser && currentUser.id === profile.id);
    const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) || null;
    const canonicalUrl = `https://phimviethay.pages.dev/nguoi-dung/${encodeURIComponent(profile.username)}`;

    return (
        <div className="min-h-screen bg-[var(--bg-body)] text-white pb-20">
            <Helmet>
                <title>{displayName} (@{profile.username}) | PhimVietHay</title>
                <meta
                    name="description"
                    content={`Hồ sơ thành viên ${displayName} (@${profile.username}) trên PhimVietHay — Cấp ${levelInfo.level} (${levelInfo.title}), ${playlists.length} playlist công khai và ${profile.stats?.reviewCount ?? reviewPagination.total} bài đánh giá phim.`}
                />
                <link rel="canonical" href={canonicalUrl} />
                <meta property="og:title" content={`${displayName} (@${profile.username}) | PhimVietHay`} />
                <meta
                    property="og:description"
                    content={`Xem bộ sưu tập phim công khai và các bài đánh giá từ ${displayName} trên PhimVietHay.`}
                />
                <meta property="og:url" content={canonicalUrl} />
            </Helmet>

            {/* HERO BANNER */}
            <div className="relative h-56 sm:h-68 md:h-80 w-full overflow-hidden bg-gradient-to-br from-[#1b0b12] via-[#111827] to-[#09090b]">
                {profile.banner_url ? (
                    <img
                        src={profile.banner_url}
                        alt={`Ảnh bìa của ${displayName}`}
                        className="w-full h-full object-cover object-center opacity-80"
                    />
                ) : (
                    <div
                        className="w-full h-full opacity-60"
                        style={{
                            background:
                                'radial-gradient(circle at 20% 30%, color-mix(in srgb, var(--accent) 45%, transparent), transparent 55%), radial-gradient(circle at 80% 70%, rgba(245, 158, 11, 0.25), transparent 55%)',
                        }}
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-body)] via-[var(--bg-body)]/45 to-black/30" />
            </div>

            {/* PROFILE HEADER CARD */}
            <div className="container mx-auto px-4 md:px-10 max-w-6xl -mt-20 md:-mt-24 relative z-10">
                <div className="bg-black/55 border border-white/10 rounded-3xl p-5 sm:p-6 md:p-8 backdrop-blur-md shadow-2xl">
                    <div className="flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
                        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left min-w-0">
                            <UserAvatar
                                user={profile}
                                className="w-24 h-24 sm:w-28 sm:h-28 shadow-2xl"
                                fontSize="text-3xl"
                            />
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-1.5">
                                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">
                                        {displayName}
                                    </h1>
                                    {(profile.role === 'admin' || profile.role === 'super_admin') && (
                                        <span className="bg-red-600/90 text-white text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider shadow">
                                            {getRoleLabel(profile.role)}
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1.5 text-xs sm:text-sm text-gray-300 mb-3">
                                    <span className="font-mono text-gray-400">@{profile.username}</span>
                                    <span className="text-white/20">•</span>
                                    <span className="inline-flex items-center gap-1.5 text-gray-300">
                                        <FaCalendarAlt className="text-gray-400 text-xs" />
                                        {formatJoinDate(profile.created_at)}
                                    </span>
                                </div>

                                {/* Level & EXP Progress */}
                                <div className="max-w-sm mx-auto sm:mx-0">
                                    <div className="flex items-center justify-between gap-4 text-[11px] font-bold mb-1">
                                        <span className="inline-flex items-center gap-1.5 text-amber-300">
                                            <FaCrown className="text-amber-400" />
                                            Cấp {levelInfo.level} • {levelInfo.title}
                                        </span>
                                        <span className="text-yellow-400/90 font-mono">
                                            {levelInfo.exp}
                                            {levelInfo.nextMilestone ? ` / ${levelInfo.nextMilestone.exp} EXP` : ' EXP'}
                                        </span>
                                    </div>
                                    <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden border border-white/10">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500"
                                            style={{ width: `${levelInfo.progressPercent}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Actions & Stats */}
                        <div className="flex flex-col items-center md:items-end gap-3 shrink-0">
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition inline-flex items-center gap-2 cursor-pointer"
                                >
                                    {copied ? (
                                        <>
                                            <FaCheck className="text-emerald-400" /> Đã sao chép link
                                        </>
                                    ) : (
                                        <>
                                            <FaShareAlt /> Chia sẻ hồ sơ
                                        </>
                                    )}
                                </button>

                                {isOwner && (
                                    <Link
                                        to="/ho-so"
                                        className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:brightness-110 text-xs font-bold text-white transition inline-flex items-center gap-2 shadow-lg"
                                    >
                                        <FaUserEdit /> Chỉnh sửa hồ sơ
                                    </Link>
                                )}
                            </div>

                            <div className="flex items-center gap-3 text-xs">
                                <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
                                    <span className="font-black text-white">{playlists.length}</span>
                                    <span className="text-gray-400 ml-1">Playlist</span>
                                </div>
                                <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-center">
                                    <span className="font-black text-white">
                                        {profile.stats?.reviewCount ?? reviewPagination.total}
                                    </span>
                                    <span className="text-gray-400 ml-1">Bài viết</span>
                                </div>
                                <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                                    <span className="font-black text-amber-300">{profile.exp || 0}</span>
                                    <span className="text-amber-300/70 ml-1">EXP</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* TABS SWITCHER */}
                <div className="flex items-center gap-2.5 mt-6 mb-6 border-b border-white/10 pb-3 overflow-x-auto scrollbar-hide">
                    <button
                        type="button"
                        onClick={() => setActiveTab('playlists')}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'playlists'
                                ? 'bg-[var(--accent)] text-white shadow-lg'
                                : 'bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10'
                        }`}
                    >
                        <FaLayerGroup />
                        <span>Playlist công khai ({playlists.length})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('reviews')}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap cursor-pointer ${
                            activeTab === 'reviews'
                                ? 'bg-[var(--accent)] text-white shadow-lg'
                                : 'bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10'
                        }`}
                    >
                        <FaCommentDots />
                        <span>Bài viết Diễn đàn ({profile.stats?.reviewCount ?? reviewPagination.total})</span>
                    </button>
                </div>

                {/* TAB 1: PLAYLIST CÔNG KHAI */}
                {activeTab === 'playlists' && (
                    <div>
                        {loadingPlaylists ? (
                            <div className="flex justify-center py-16 text-gray-400 gap-2 items-center text-sm">
                                <FaSpinner className="animate-spin" /> Đang tải bộ sưu tập công khai...
                            </div>
                        ) : playlists.length === 0 ? (
                            <div className="py-16 text-center bg-black/40 border border-dashed border-white/10 rounded-3xl">
                                <FaLayerGroup className="mx-auto text-4xl text-gray-600 mb-3" />
                                <p className="text-base font-bold text-gray-300">Chưa có playlist công khai nào</p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {displayName} chưa chia sẻ danh sách phim nào ra công khai.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Selector cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                    {playlists.map((pl) => {
                                        const isSelected = pl.id === selectedPlaylistId;
                                        return (
                                            <button
                                                key={pl.id}
                                                type="button"
                                                onClick={() => handleSelectPlaylist(pl.id)}
                                                className={`text-left flex items-center gap-3.5 p-3.5 rounded-2xl border transition cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-[var(--accent)]/15 border-[var(--accent)] shadow-lg'
                                                        : 'bg-black/45 hover:bg-white/5 border-white/10'
                                                }`}
                                            >
                                                <div className="w-14 h-16 rounded-xl overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                                                    {pl.cover_thumb ? (
                                                        <img
                                                            src={pl.cover_thumb}
                                                            alt={pl.title}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <span className="text-2xl">{pl.icon || '🎬'}</span>
                                                    )}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span>{pl.icon || '🎬'}</span>
                                                        <h3 className="font-bold text-sm text-white truncate">{pl.title}</h3>
                                                    </div>
                                                    {pl.description && (
                                                        <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">{pl.description}</p>
                                                    )}
                                                    <div className="text-[11px] text-gray-400 mt-1 font-medium">
                                                        {pl.movie_count || 0} phim • {formatShortDate(pl.created_at)}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Movies inside active playlist */}
                                {activePlaylist && (
                                    <div className="bg-black/35 border border-white/10 rounded-3xl p-4 sm:p-6">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-white/10">
                                            <div>
                                                <h2 className="text-lg font-black text-white flex items-center gap-2">
                                                    <span>{activePlaylist.icon || '🎬'}</span>
                                                    <span>{activePlaylist.title}</span>
                                                </h2>
                                                {activePlaylist.description && (
                                                    <p className="text-xs text-gray-400 mt-1">{activePlaylist.description}</p>
                                                )}
                                            </div>
                                            <span className="text-xs text-gray-400 font-semibold shrink-0">
                                                {playlistMovies.length} bộ phim
                                            </span>
                                        </div>

                                        {loadingMovies ? (
                                            <div className="flex justify-center py-14">
                                                <div className="animate-spin rounded-full h-9 w-9 border-t-2 border-[var(--accent)]" />
                                            </div>
                                        ) : playlistMovies.length === 0 ? (
                                            <div className="py-12 text-center text-sm text-gray-400">
                                                Danh sách này chưa có phim nào.
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 gap-y-8">
                                                {playlistMovies.map((movie) => (
                                                    <MovieCard key={movie._id || movie.slug} movie={movie} />
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 2: BÀI VIẾT DIỄN ĐÀN */}
                {activeTab === 'reviews' && (
                    <div>
                        {loadingReviews ? (
                            <div className="flex justify-center py-16 text-gray-400 gap-2 items-center text-sm">
                                <FaSpinner className="animate-spin" /> Đang tải bài viết của {displayName}...
                            </div>
                        ) : reviews.length === 0 ? (
                            <div className="py-16 text-center bg-black/40 border border-dashed border-white/10 rounded-3xl">
                                <FaCommentDots className="mx-auto text-4xl text-gray-600 mb-3" />
                                <p className="text-base font-bold text-gray-300">Chưa có bài đánh giá nào</p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {displayName} chưa đăng cảm nghĩ phim trên diễn đàn.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {reviews.map((rev) => {
                                    const isRevealed = revealedSpoilers.has(rev.id);
                                    return (
                                        <article
                                            key={rev.id}
                                            className="bg-black/50 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl backdrop-blur-sm hover:border-white/20 transition"
                                        >
                                            <div className="flex items-start justify-between gap-3 mb-3">
                                                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
                                                    <span className="font-bold text-white">{displayName}</span>
                                                    {rev.feeling && (
                                                        <span>
                                                            đang cảm thấy{' '}
                                                            <strong className="text-amber-300">{rev.feeling}</strong>
                                                        </span>
                                                    )}
                                                    {Boolean(rev.is_verified_watcher) && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
                                                            <FaCheckCircle className="text-[9px]" /> Đã xem phim
                                                        </span>
                                                    )}
                                                    <span className="text-[11px] text-gray-500">
                                                        · {formatShortDate(rev.created_at)}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 font-black text-xs shrink-0">
                                                    <FaStar className="text-[10px]" />
                                                    <span>{rev.rating}</span>
                                                    <span className="text-yellow-400/50 text-[10px] font-normal">/10</span>
                                                </div>
                                            </div>

                                            {Boolean(rev.is_spoil) && !isRevealed ? (
                                                <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-3.5 my-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                                                    <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                                                        <FaExclamationTriangle />
                                                        <span>Bài viết có tiết lộ nội dung (Spoiler)</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSpoiler(rev.id)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition cursor-pointer"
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

                                            {/* Phim được nhắc đến + link sang diễn đàn */}
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
                                                <Link
                                                    to={`/phim/${rev.movie_slug}`}
                                                    className="flex items-center gap-3 p-2 rounded-xl bg-black/40 hover:bg-white/5 border border-white/10 transition flex-1 min-w-0 group/film"
                                                >
                                                    {rev.movie_thumb ? (
                                                        <img
                                                            src={rev.movie_thumb}
                                                            alt={rev.movie_name}
                                                            className="w-9 h-12 rounded-lg object-cover shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="w-9 h-12 rounded-lg bg-gray-800 flex items-center justify-center text-gray-500 shrink-0">
                                                            <FaFilm size={12} />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-[10px] text-gray-400 uppercase font-bold">Phim đánh giá</div>
                                                        <div className="text-xs sm:text-sm font-bold text-white group-hover/film:text-[var(--accent)] transition truncate">
                                                            {rev.movie_name}
                                                        </div>
                                                    </div>
                                                </Link>

                                                <div className="flex items-center justify-between sm:justify-end gap-4 text-xs text-gray-400 shrink-0">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <FaHeart className={rev.likes_count > 0 ? 'text-red-500' : 'text-gray-500'} />
                                                        {rev.likes_count || 0}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <FaRegCommentDots className="text-gray-500" />
                                                        {rev.comments_count || 0}
                                                    </span>
                                                    <Link
                                                        to={`/dien-dan?post=${rev.id}`}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold transition"
                                                    >
                                                        <span>Thảo luận</span>
                                                        <FaArrowRight size={10} />
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}

                                {/* Pagination */}
                                {reviewPagination.totalPages > 1 && (
                                    <div className="flex items-center justify-center gap-2 pt-3">
                                        {Array.from({ length: reviewPagination.totalPages }, (_, i) => i + 1).map((p) => (
                                            <button
                                                key={p}
                                                type="button"
                                                onClick={() => {
                                                    setReviewPage(p);
                                                    loadUserReviews(profile.id, p);
                                                    window.scrollTo({ top: 260, behavior: 'smooth' });
                                                }}
                                                className={`w-9 h-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                                                    reviewPage === p
                                                        ? 'bg-[var(--accent)] text-white shadow-lg'
                                                        : 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10'
                                                }`}
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
