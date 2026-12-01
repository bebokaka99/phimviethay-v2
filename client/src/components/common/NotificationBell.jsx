import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FaBell, FaCheckDouble, FaSyncAlt, FaTimes, FaFilm,
    FaHeart, FaCommentDots, FaReply, FaCrown
} from 'react-icons/fa';
import UserAvatar from './UserAvatar';
import {
    getNotifications,
    syncFavoriteEpisodes,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
} from '../../services/notificationService';

function timeAgo(dateInput) {
    if (!dateInput) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
    if (diffSec < 60) return 'Vừa xong';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} ngày trước`;
    return new Date(dateInput).toLocaleDateString('vi-VN');
}

function getTypeBadge(type) {
    switch (type) {
        case 'new_episode':
            return { icon: <FaFilm className="text-[10px]" />, cls: 'bg-red-500 text-white' };
        case 'review_like':
            return { icon: <FaHeart className="text-[10px]" />, cls: 'bg-rose-500 text-white' };
        case 'review_comment':
            return { icon: <FaCommentDots className="text-[10px]" />, cls: 'bg-sky-500 text-white' };
        case 'comment_reply':
            return { icon: <FaReply className="text-[10px]" />, cls: 'bg-emerald-500 text-white' };
        case 'level_up':
            return { icon: <FaCrown className="text-[10px]" />, cls: 'bg-amber-500 text-black' };
        default:
            return { icon: <FaBell className="text-[10px]" />, cls: 'bg-white/20 text-white' };
    }
}

const NotificationBell = ({ user }) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncHint, setSyncHint] = useState('');
    const containerRef = useRef(null);

    const loadNotifications = useCallback(async ({ silent = true } = {}) => {
        if (!user) return;
        if (!silent) setLoading(true);
        try {
            const data = await getNotifications({ limit: 25 });
            setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
            setUnreadCount(Number(data?.unreadCount || 0));
        } finally {
            if (!silent) setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            return;
        }
        loadNotifications({ silent: true });

        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                loadNotifications({ silent: true });
            }
        }, 60000);

        const onCustomRefresh = () => loadNotifications({ silent: true });
        window.addEventListener('pvh:notifications-updated', onCustomRefresh);

        return () => {
            clearInterval(interval);
            window.removeEventListener('pvh:notifications-updated', onCustomRefresh);
        };
    }, [user, loadNotifications]);

    useEffect(() => {
        const handleOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        const handleEsc = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleEsc);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleEsc);
        };
    }, []);

    if (!user) return null;

    const handleToggleOpen = () => {
        const next = !open;
        setOpen(next);
        setSyncHint('');
        if (next) {
            loadNotifications({ silent: notifications.length > 0 });
        }
    };

    const handleSyncFavorites = async () => {
        if (syncing) return;
        setSyncing(true);
        setSyncHint('');
        try {
            const res = await syncFavoriteEpisodes();
            setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
            setUnreadCount(Number(res?.unreadCount || 0));
            if (res?.checked === 0) {
                setSyncHint('Tủ phim của bạn đang trống.');
            } else if (res?.updatedCount > 0) {
                setSyncHint(`Phát hiện ${res.updatedCount} phim có tập mới!`);
            } else {
                setSyncHint(`Đã kiểm tra ${res.checked} phim: chưa có tập mới.`);
            }
        } catch {
            setSyncHint('Không thể kiểm tra lúc này.');
        } finally {
            setSyncing(false);
        }
    };

    const handleMarkAllRead = async () => {
        if (unreadCount === 0) return;
        setUnreadCount(0);
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
        await markAllNotificationsRead();
    };

    const handleItemClick = async (item) => {
        if (!item.is_read) {
            setNotifications((prev) =>
                prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n))
            );
            setUnreadCount((c) => Math.max(0, c - 1));
            markNotificationRead(item.id);
        }
        setOpen(false);
        if (item.link) {
            navigate(item.link);
        }
    };

    const handleDeleteItem = async (e, id) => {
        e.stopPropagation();
        const target = notifications.find((n) => n.id === id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        if (target && !target.is_read) {
            setUnreadCount((c) => Math.max(0, c - 1));
        }
        const res = await deleteNotification(id);
        if (res && typeof res.unreadCount === 'number') {
            setUnreadCount(res.unreadCount);
        }
    };

    return (
        <div className="relative" ref={containerRef}>
            <button
                type="button"
                onClick={handleToggleOpen}
                aria-label="Thông báo"
                aria-expanded={open}
                className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border transition-all ${
                    open
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:text-white hover:bg-white/10'
                }`}
                title="Thông báo"
            >
                <FaBell className="text-sm sm:text-base" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-black flex items-center justify-center shadow-lg border border-black/40 leading-none">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-[68px] sm:top-full sm:mt-3 sm:w-[390px] bg-[#111]/60 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[130] animate-fade-in-up">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-white/[0.02]">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-white">Thông báo</span>
                            {unreadCount > 0 && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/40">
                                    {unreadCount} mới
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handleSyncFavorites}
                                disabled={syncing}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-gray-200 transition disabled:opacity-60"
                                title="Kiểm tra tập mới cho phim trong Tủ phim"
                            >
                                <FaSyncAlt className={`text-[10px] ${syncing ? 'animate-spin text-[var(--accent)]' : 'text-gray-400'}`} />
                                <span className="hidden xs:inline">Tủ phim</span>
                            </button>
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={handleMarkAllRead}
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-gray-200 transition"
                                    title="Đánh dấu tất cả đã đọc"
                                >
                                    <FaCheckDouble className="text-[10px] text-emerald-400" />
                                    <span>Đọc hết</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {syncHint && (
                        <div className="px-4 py-2 text-[11px] font-medium text-amber-300 bg-amber-500/10 border-b border-amber-500/20">
                            {syncHint}
                        </div>
                    )}

                    {/* List */}
                    <div className="max-h-[68vh] sm:max-h-[420px] overflow-y-auto custom-scrollbar divide-y divide-white/5">
                        {loading ? (
                            <div className="p-6 text-center text-xs text-gray-400">Đang tải thông báo...</div>
                        ) : notifications.length === 0 ? (
                            <div className="p-8 text-center">
                                <FaBell className="text-3xl text-gray-600 mx-auto mb-2.5" />
                                <p className="text-xs font-semibold text-gray-300">Chưa có thông báo nào</p>
                                <p className="text-[11px] text-gray-500 mt-1">
                                    Khi có tập mới ở Tủ phim hoặc tương tác từ cộng đồng, bạn sẽ nhận thông báo tại đây.
                                </p>
                            </div>
                        ) : (
                            notifications.map((n) => {
                                const badge = getTypeBadge(n.type);
                                const isNewEp = n.type === 'new_episode';
                                const thumb = n.meta?.movie_thumb;

                                return (
                                    <div
                                        key={n.id}
                                        onClick={() => handleItemClick(n)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && handleItemClick(n)}
                                        className={`group relative flex items-start gap-3 p-3.5 cursor-pointer transition hover:bg-white/10 ${
                                            n.is_read ? 'opacity-80' : 'bg-white/[0.04]'
                                        }`}
                                    >
                                        {/* Avatar / Poster / Icon */}
                                        <div className="relative flex-shrink-0">
                                            {isNewEp && thumb ? (
                                                <img
                                                    src={thumb}
                                                    alt={n.meta?.movie_name || n.title}
                                                    className="w-11 h-14 object-cover rounded-lg border border-white/15"
                                                />
                                            ) : n.actor_id ? (
                                                <UserAvatar
                                                    user={{
                                                        username: n.actor_username,
                                                        fullname: n.actor_fullname,
                                                        avatar: n.actor_avatar,
                                                        current_frame: n.actor_frame,
                                                        exp: n.actor_exp,
                                                    }}
                                                    className="w-10 h-10"
                                                    fontSize="text-xs"
                                                />
                                            ) : (
                                                <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                                                    <FaCrown />
                                                </div>
                                            )}
                                            <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center border border-black/60 shadow ${badge.cls}`}>
                                                {badge.icon}
                                            </span>
                                        </div>

                                        {/* Text */}
                                        <div className="flex-1 min-w-0 pr-4">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-xs font-bold text-white leading-snug line-clamp-1">
                                                    {n.title}
                                                </span>
                                                {isNewEp && n.meta?.episode_current && (
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/30">
                                                        {n.meta.episode_current}
                                                    </span>
                                                )}
                                            </div>
                                            {n.message && (
                                                <p className="text-[11px] text-gray-300 mt-0.5 line-clamp-2 leading-relaxed">
                                                    {n.message}
                                                </p>
                                            )}
                                            <span className="text-[10px] text-gray-500 mt-1 block">
                                                {timeAgo(n.created_at)}
                                            </span>
                                        </div>

                                        {/* Unread dot + Delete */}
                                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                                            {!n.is_read && (
                                                <span className="w-2 h-2 rounded-full bg-[var(--accent)] mt-1" />
                                            )}
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteItem(e, n.id)}
                                                className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-500 hover:text-red-400 transition"
                                                title="Xóa thông báo"
                                            >
                                                <FaTimes className="text-[10px]" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
