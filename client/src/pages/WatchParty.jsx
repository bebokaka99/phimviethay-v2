import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaPaperPlane, FaUserFriends, FaCopy, FaCheck, FaPlay, FaSearch,
    FaTimes, FaPowerOff, FaSpinner, FaCrown, FaTrash, FaChevronDown,
    FaChevronUp, FaFilm, FaArrowLeft, FaCheckCircle, FaExclamationCircle,
    FaServer
} from 'react-icons/fa';
import socket from '../services/socket';
import axios from '../services/axiosConfig';
import WatchPartyPlayer from '../components/movies/WatchPartyPlayer';
import UserAvatar from '../components/common/UserAvatar';
import { getMovieDetail, searchMovies, IMG_URL } from '../services/movieService';
import { getCurrentUser } from '../services/authService';

const QUICK_REACTIONS = ['❤️', '😂', '😱', '🔥', '😭', '👏'];
const createClientEventId = (now = Date.now()) => `${now}_${Math.random().toString(36).slice(2, 6)}`;

const ChatMessage = ({ msg, isMe, isHost, onDelete }) => {
    const avatarUser = {
        fullname: msg.user?.name,
        username: msg.user?.username,
        avatar: msg.user?.avatar,
        exp: msg.user?.exp || 0,
        current_frame: msg.user?.current_frame || 'default',
        role: msg.user?.role,
    };

    return (
        <div className={`flex items-start gap-2.5 mb-3.5 animate-fade-in-up group ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className="shrink-0 relative mt-0.5">
                <UserAvatar user={avatarUser} className="w-8 h-8" fontSize="text-xs" />
                {msg.user?.isHost && (
                    <span className="absolute -top-1 -right-1 bg-amber-400 text-black text-[8px] p-0.5 rounded-full shadow">
                        <FaCrown />
                    </span>
                )}
            </div>
            <div className={`flex flex-col max-w-[78%] ${isMe ? 'items-end' : 'items-start'}`}>
                {!isMe && (
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[11px] font-bold ${msg.user?.isHost ? 'text-amber-400' : 'text-gray-300'}`}>
                            {msg.user?.name}
                        </span>
                        {msg.user?.isHost && (
                            <span className="text-[9px] bg-amber-500/15 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30 font-bold">
                                Chủ phòng
                            </span>
                        )}
                    </div>
                )}
                <div className="relative group/msg">
                    <div
                        className={`px-3.5 py-2 text-xs sm:text-sm shadow-md break-words leading-relaxed ${
                            isMe
                                ? 'bg-[var(--accent)] text-white rounded-2xl rounded-tr-sm'
                                : 'bg-white/[0.06] text-gray-100 border border-white/10 rounded-2xl rounded-tl-sm'
                        }`}
                    >
                        {msg.text}
                    </div>
                    {isHost && (
                        <button
                            type="button"
                            onClick={() => onDelete(msg.id)}
                            className={`absolute top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-red-400 bg-black/70 rounded-full opacity-0 group-hover/msg:opacity-100 transition cursor-pointer ${
                                isMe ? '-left-8' : '-right-8'
                            }`}
                            title="Xóa tin nhắn"
                        >
                            <FaTrash size={10} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

const ViewerList = ({ viewers, onClose }) => (
    <div className="absolute top-12 left-3 right-3 z-50 bg-[#0d111a]/95 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl animate-fade-in overflow-hidden max-h-64 flex flex-col">
        <div className="px-3.5 py-2.5 bg-white/5 border-b border-white/10 flex justify-between items-center">
            <span className="text-xs font-bold text-gray-200 uppercase tracking-wider">
                Đang xem ({viewers.length})
            </span>
            <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-white p-1 cursor-pointer"
                aria-label="Đóng danh sách"
            >
                <FaTimes size={12} />
            </button>
        </div>
        <div className="overflow-y-auto custom-scrollbar p-2 space-y-1">
            {viewers.map((v, i) => (
                <div key={v.id || i} className="flex items-center gap-2.5 p-2 hover:bg-white/5 rounded-xl transition">
                    <UserAvatar
                        user={{
                            fullname: v.name,
                            username: v.username,
                            avatar: v.avatar,
                            exp: v.exp || 0,
                            current_frame: v.current_frame || 'default',
                            role: v.role,
                        }}
                        className="w-8 h-8"
                        fontSize="text-xs"
                    />
                    <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        {v.username ? (
                            <Link
                                to={`/nguoi-dung/${encodeURIComponent(v.username)}`}
                                className={`text-xs sm:text-sm font-bold truncate hover:underline ${
                                    v.isHost ? 'text-amber-300' : 'text-gray-200'
                                }`}
                            >
                                {v.name}
                            </Link>
                        ) : (
                            <span className={`text-xs sm:text-sm font-bold truncate ${v.isHost ? 'text-amber-300' : 'text-gray-200'}`}>
                                {v.name}
                            </span>
                        )}
                        {v.isHost && <FaCrown className="text-amber-400 text-[10px] shrink-0" />}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const WatchParty = () => {
    const { roomId } = useParams();
    const navigate = useNavigate();

    const [currentUser] = useState(() => {
        const user = getCurrentUser();
        if (user) {
            return {
                id: user.id || user._id,
                name: user.fullname || user.name || user.username,
                username: user.username || null,
                avatar: user.avatar || null,
                exp: user.exp || 0,
                current_frame: user.current_frame || 'default',
                role: user.role || 'user',
            };
        }
        let guestId = localStorage.getItem('wp_guest_id');
        if (!guestId) {
            guestId = `guest_${Math.floor(Math.random() * 1000000)}`;
            localStorage.setItem('wp_guest_id', guestId);
        }
        return { id: guestId, name: `Khách ${guestId.split('_')[1]}`, username: null, avatar: null };
    });

    const [roomName, setRoomName] = useState('');
    const [isHost, setIsHost] = useState(false);
    const [isJoined, setIsJoined] = useState(false);
    const [joinError, setJoinError] = useState('');

    const [messages, setMessages] = useState([]);
    const [inputMsg, setInputMsg] = useState('');
    const [viewers, setViewers] = useState([]);
    const [showViewerList, setShowViewerList] = useState(false);

    const [movie, setMovie] = useState(null);
    const [episodes, setEpisodes] = useState([]);
    const [currentServerIndex, setCurrentServerIndex] = useState(0);
    const [currentEpisode, setCurrentEpisode] = useState(null);
    const [extractedCache, setExtractedCache] = useState({});

    const [initialTime, setInitialTime] = useState(0);
    const [hostCurrentTime, setHostCurrentTime] = useState(0);
    const [isReadyToWatch, setIsReadyToWatch] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isHostPaused, setIsHostPaused] = useState(false);

    const [toast, setToast] = useState(null);
    const [copiedInvite, setCopiedInvite] = useState(false);
    const [confirmEndOpen, setConfirmEndOpen] = useState(false);
    const [floatingReactions, setFloatingReactions] = useState([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);

    // Refs tránh reconnect socket khi state đổi
    const isHostRef = useRef(isHost);
    const currentMovieRef = useRef(null);
    const episodesRef = useRef([]);
    const currentServerIndexRef = useRef(0);
    const currentEpisodeRef = useRef(null);
    const artInstanceRef = useRef(null);
    const isRemoteUpdate = useRef(false);
    const searchTimeoutRef = useRef(null);
    const messagesContainerRef = useRef(null);
    const lastReactionSentRef = useRef(0);

    useEffect(() => { isHostRef.current = isHost; }, [isHost]);
    useEffect(() => { currentMovieRef.current = movie; }, [movie]);
    useEffect(() => { episodesRef.current = episodes; }, [episodes]);
    useEffect(() => { currentServerIndexRef.current = currentServerIndex; }, [currentServerIndex]);
    useEffect(() => { currentEpisodeRef.current = currentEpisode; }, [currentEpisode]);

    const showToast = useCallback((type, message) => {
        setToast({ type, message });
    }, []);

    useEffect(() => {
        if (!toast) return undefined;
        const t = setTimeout(() => setToast(null), 3200);
        return () => clearTimeout(t);
    }, [toast]);

    useEffect(() => {
        if (messagesContainerRef.current) {
            const el = messagesContainerRef.current;
            el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        }
    }, [messages]);

    const loadMovieData = useCallback(async (slug, targetEpSlug = null, targetServerIdx = 0) => {
        try {
            const data = await getMovieDetail(slug);
            if (!data?.status) return;
            const serverList = data.episodes || [];
            setMovie(data.movie);
            setEpisodes(serverList);
            const safeServerIdx = serverList[targetServerIdx] ? targetServerIdx : 0;
            setCurrentServerIndex(safeServerIdx);
            const serverEps = serverList[safeServerIdx]?.server_data || [];
            const matchedEp = targetEpSlug ? serverEps.find((e) => e.slug === targetEpSlug) : null;
            setCurrentEpisode(matchedEp || serverEps[0] || null);
        } catch {
            showToast('error', 'Không tải được dữ liệu phim.');
        }
    }, [showToast]);

    // Tách m3u8 từ embed Vsmov (cache theo link_embed) hoặc fallback Nguồn C / iframe
    const vsmovEmbedToExtract = useMemo(() => {
        if (!currentEpisode || currentEpisode.link_m3u8 || !currentEpisode.link_embed) return '';
        const isNguonC = Boolean(
            currentEpisode.is_nguonc ||
            currentEpisode.link_embed.includes('streamc') ||
            currentEpisode.link_embed.includes('nguonc')
        );
        return isNguonC ? '' : currentEpisode.link_embed;
    }, [currentEpisode]);

    useEffect(() => {
        if (!vsmovEmbedToExtract || extractedCache[vsmovEmbedToExtract]) return undefined;
        let cancelled = false;
        axios
            .get('/extract-m3u8', { params: { embed: vsmovEmbedToExtract } })
            .then((res) => {
                if (cancelled) return;
                const entry = res?.m3u8
                    ? { url: res.m3u8, subtitles: Array.isArray(res.subtitles) ? res.subtitles : [], isEmbed: false }
                    : { url: vsmovEmbedToExtract, subtitles: [], isEmbed: true };
                setExtractedCache((prev) => ({ ...prev, [vsmovEmbedToExtract]: entry }));
            })
            .catch(() => {
                if (!cancelled) {
                    setExtractedCache((prev) => ({
                        ...prev,
                        [vsmovEmbedToExtract]: { url: vsmovEmbedToExtract, subtitles: [], isEmbed: true },
                    }));
                }
            });

        return () => { cancelled = true; };
    }, [vsmovEmbedToExtract, extractedCache]);

    const resolvedStream = useMemo(() => {
        if (!currentEpisode) return { url: '', subtitles: [], isEmbed: false, loading: false };
        if (currentEpisode.link_m3u8) {
            return { url: currentEpisode.link_m3u8, subtitles: [], isEmbed: false, loading: false };
        }
        if (!currentEpisode.link_embed) {
            return { url: '', subtitles: [], isEmbed: false, loading: false };
        }
        if (vsmovEmbedToExtract) {
            const cached = extractedCache[vsmovEmbedToExtract];
            if (!cached) return { url: '', subtitles: [], isEmbed: false, loading: true };
            return { ...cached, loading: false };
        }
        return { url: currentEpisode.link_embed, subtitles: [], isEmbed: true, loading: false };
    }, [currentEpisode, vsmovEmbedToExtract, extractedCache]);

    const handleFatalStreamError = useCallback(() => {
        if (!vsmovEmbedToExtract) return;
        setExtractedCache((prev) => ({
            ...prev,
            [vsmovEmbedToExtract]: { url: vsmovEmbedToExtract, subtitles: [], isEmbed: true },
        }));
        showToast('error', 'Nguồn HLS trực tiếp bị chặn bởi máy chủ phim — đã tự động chuyển sang trình phát dự phòng!');
    }, [vsmovEmbedToExtract, showToast]);

    // --- SOCKET CORE ---
    useEffect(() => {
        if (!roomId) return undefined;
        socket.connect();

        let hostSecret;
        try {
            hostSecret = sessionStorage.getItem(`wp_host_secret_${roomId}`) || undefined;
        } catch { /* ignore */ }

        socket.emit('join_room', { roomId, userId: currentUser.id, userInfo: currentUser, hostSecret });

        const onErrorJoin = (msg) => {
            setJoinError(msg || 'Phòng không tồn tại hoặc đã giải tán!');
        };

        const onJoinedSuccess = (data) => {
            setJoinError('');
            setIsJoined(true);
            setIsHost(Boolean(data.isHost));
            setRoomName(data.roomName || `Phòng #${roomId}`);
            if (Array.isArray(data.recentMessages) && data.recentMessages.length > 0) {
                setMessages(
                    data.recentMessages.map((m) => ({
                        ...m,
                        isMe: String(m.user?.id) === String(currentUser.id),
                    }))
                );
            }
            if (data.movie?.slug) {
                loadMovieData(data.movie.slug, data.epSlug || null, data.serverIndex || 0);
            }
            if (data.playbackState) {
                setInitialTime(Number(data.playbackState.time) || 0);
                setHostCurrentTime(Number(data.playbackState.time) || 0);
                setIsHostPaused(!data.playbackState.isPlaying);
            }
            if (data.isHost) setIsReadyToWatch(true);
        };

        const onRoleUpdate = (data) => {
            setIsHost(Boolean(data.isHost));
            if (data.isHost) {
                setIsReadyToWatch(true);
                showToast('success', 'Bạn đã trở thành Chủ phòng!');
            }
        };

        const onRoomDestroyed = (reason) => {
            try { sessionStorage.removeItem(`wp_host_secret_${roomId}`); } catch { /* ignore */ }
            setJoinError(reason || 'Phòng đã giải tán.');
        };

        const onUpdateViewers = (data) => setViewers(Array.isArray(data) ? data : []);

        const onReceiveVideoAction = (data) => {
            const art = artInstanceRef.current;
            if (data.action !== 'request_sync' && data.action !== 'heartbeat') {
                isRemoteUpdate.current = true;
            }
            if (typeof data.time === 'number') setHostCurrentTime(data.time);

            switch (data.action) {
                case 'play':
                    setIsHostPaused(false);
                    if (art) {
                        if (typeof data.time === 'number' && Math.abs(art.currentTime - data.time) > 2) {
                            art.currentTime = data.time;
                        }
                        if (!art.playing) art.play().catch(() => {});
                    }
                    break;
                case 'pause':
                    setIsHostPaused(true);
                    if (art) {
                        art.pause();
                        if (typeof data.time === 'number') art.currentTime = data.time;
                    }
                    break;
                case 'seek':
                    if (art && typeof data.time === 'number') art.currentTime = data.time;
                    break;
                case 'heartbeat':
                    if (typeof data.isPlaying === 'boolean') setIsHostPaused(!data.isPlaying);
                    break;
                case 'change_movie':
                    if (data.slug && data.slug !== currentMovieRef.current?.slug) {
                        setIsReadyToWatch(false);
                        setInitialTime(0);
                        setHostCurrentTime(0);
                        setIsHostPaused(false);
                        loadMovieData(data.slug, data.epSlug || null, data.serverIndex || 0);
                    }
                    break;
                case 'change_ep': {
                    const sIdx = data.serverIndex ?? currentServerIndexRef.current ?? 0;
                    const serverEps = episodesRef.current[sIdx]?.server_data || [];
                    const foundEp = serverEps.find((e) => e.slug === data.epSlug);
                    if (foundEp) {
                        setCurrentServerIndex(sIdx);
                        setCurrentEpisode(foundEp);
                        setInitialTime(0);
                        setHostCurrentTime(0);
                        setIsHostPaused(false);
                    } else if (data.slug) {
                        loadMovieData(data.slug, data.epSlug, sIdx);
                    }
                    break;
                }
                case 'change_server': {
                    const sIdx = Number(data.serverIndex) || 0;
                    setCurrentServerIndex(sIdx);
                    const serverEps = episodesRef.current[sIdx]?.server_data || [];
                    const foundEp = serverEps.find((e) => e.slug === data.epSlug) || serverEps[0];
                    if (foundEp) {
                        setCurrentEpisode(foundEp);
                        setInitialTime(0);
                        setHostCurrentTime(0);
                    }
                    break;
                }
                case 'sync_current_state': {
                    setIsSyncing(false);
                    const syncTime = Number(data.time) || 0;
                    setInitialTime(syncTime);
                    setHostCurrentTime(syncTime);
                    setIsHostPaused(!data.isPlaying);
                    const needMovieReload = data.slug && data.slug !== currentMovieRef.current?.slug;
                    const needEpSwitch = data.epSlug && data.epSlug !== currentEpisodeRef.current?.slug;
                    if (needMovieReload) {
                        loadMovieData(data.slug, data.epSlug || null, data.serverIndex || 0);
                    } else if (needEpSwitch) {
                        const sIdx = data.serverIndex ?? currentServerIndexRef.current ?? 0;
                        const serverEps = episodesRef.current[sIdx]?.server_data || [];
                        const ep = serverEps.find((e) => e.slug === data.epSlug);
                        if (ep) {
                            setCurrentServerIndex(sIdx);
                            setCurrentEpisode(ep);
                        }
                    } else if (art) {
                        art.currentTime = syncTime;
                        if (data.isPlaying) art.play().catch(() => {});
                        else art.pause();
                    }
                    setIsReadyToWatch(true);
                    break;
                }
                case 'request_sync':
                    if (isHostRef.current && currentMovieRef.current) {
                        socket.emit('video_action', {
                            roomId,
                            action: 'sync_current_state',
                            slug: currentMovieRef.current.slug,
                            epSlug: currentEpisodeRef.current?.slug || null,
                            serverIndex: currentServerIndexRef.current || 0,
                            time: art ? art.currentTime : 0,
                            isPlaying: art ? art.playing : false,
                        });
                    }
                    break;
                default:
                    break;
            }
            if (data.action !== 'request_sync' && data.action !== 'heartbeat') {
                setTimeout(() => { isRemoteUpdate.current = false; }, 700);
            }
        };

        const onReceiveMessage = (data) => {
            setMessages((prev) => {
                if (prev.some((m) => m.id === data.id)) return prev;
                return [...prev, { ...data, isMe: false }];
            });
        };

        const onMessageDeleted = ({ messageId }) => {
            setMessages((prev) => prev.filter((m) => m.id !== messageId));
        };

        const onReceiveReaction = (reaction) => {
            const offset = 6 + Math.floor(Math.random() * 58);
            const item = { ...reaction, offset };
            setFloatingReactions((prev) => [...prev.slice(-18), item]);
            setTimeout(() => {
                setFloatingReactions((prev) => prev.filter((r) => r.id !== item.id));
            }, 2200);
        };

        socket.on('error_join', onErrorJoin);
        socket.on('joined_success', onJoinedSuccess);
        socket.on('role_update', onRoleUpdate);
        socket.on('room_destroyed', onRoomDestroyed);
        socket.on('update_viewers', onUpdateViewers);
        socket.on('receive_video_action', onReceiveVideoAction);
        socket.on('receive_message', onReceiveMessage);
        socket.on('message_deleted', onMessageDeleted);
        socket.on('receive_reaction', onReceiveReaction);

        return () => {
            socket.off('error_join', onErrorJoin);
            socket.off('joined_success', onJoinedSuccess);
            socket.off('role_update', onRoleUpdate);
            socket.off('room_destroyed', onRoomDestroyed);
            socket.off('update_viewers', onUpdateViewers);
            socket.off('receive_video_action', onReceiveVideoAction);
            socket.off('receive_message', onReceiveMessage);
            socket.off('message_deleted', onMessageDeleted);
            socket.off('receive_reaction', onReceiveReaction);
            socket.disconnect();
        };
    }, [roomId, currentUser, loadMovieData, showToast]);

    // Host heartbeat định kỳ mỗi 4 giây giúp Guest luôn biết trạng thái thực và kiểm tra độ lệch giây
    useEffect(() => {
        if (!isHost || !movie) return undefined;
        const timer = setInterval(() => {
            const art = artInstanceRef.current;
            if (!art) return;
            socket.emit('video_action', {
                roomId,
                action: 'heartbeat',
                time: art.currentTime,
                isPlaying: art.playing,
                epSlug: currentEpisodeRef.current?.slug || null,
                serverIndex: currentServerIndexRef.current || 0,
            });
        }, 4000);
        return () => clearInterval(timer);
    }, [isHost, movie, roomId]);

    // Search Logic (Host chọn phim)
    useEffect(() => {
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        if (!searchQuery.trim()) return undefined;
        let cancelled = false;
        searchTimeoutRef.current = setTimeout(async () => {
            try {
                const res = await searchMovies(searchQuery, 1);
                if (!cancelled && res?.data?.items) {
                    setSearchResults(res.data.items.slice(0, 10));
                    setShowDropdown(true);
                }
            } catch { /* bỏ qua */ }
        }, 450);
        return () => {
            cancelled = true;
            clearTimeout(searchTimeoutRef.current);
        };
    }, [searchQuery]);

    const handleSelectMovie = (item) => {
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        setSearchQuery('');
        setSearchResults([]);
        setShowDropdown(false);
        setInitialTime(0);
        setHostCurrentTime(0);
        setIsHostPaused(false);
        loadMovieData(item.slug);
        socket.emit('video_action', {
            roomId,
            action: 'change_movie',
            slug: item.slug,
            name: item.name,
            thumb: item.thumb_url,
        });
    };

    const handleSwitchEpisode = (ep) => {
        if (!ep || !isHost) return;
        setCurrentEpisode(ep);
        setInitialTime(0);
        setHostCurrentTime(0);
        setIsHostPaused(false);
        socket.emit('video_action', {
            roomId,
            action: 'change_ep',
            slug: movie?.slug,
            epSlug: ep.slug,
            serverIndex: currentServerIndex,
        });
    };

    const handleSwitchServer = (sIdx) => {
        if (!isHost || !episodes[sIdx]) return;
        setCurrentServerIndex(sIdx);
        const serverEps = episodes[sIdx].server_data || [];
        const matched = serverEps.find((e) => e.slug === currentEpisode?.slug) || serverEps[0] || null;
        setCurrentEpisode(matched);
        setInitialTime(0);
        setHostCurrentTime(0);
        socket.emit('video_action', {
            roomId,
            action: 'change_server',
            slug: movie?.slug,
            epSlug: matched?.slug || null,
            serverIndex: sIdx,
        });
    };

    const activeServerEpisodes = episodes[currentServerIndex]?.server_data || [];
    const currentEpIdx = activeServerEpisodes.findIndex((e) => e.slug === currentEpisode?.slug);
    const hasNextEp = currentEpIdx >= 0 && currentEpIdx < activeServerEpisodes.length - 1;
    const handleNextEp = () => {
        if (hasNextEp) handleSwitchEpisode(activeServerEpisodes[currentEpIdx + 1]);
    };

    const handleJoinSession = () => {
        setIsSyncing(true);
        socket.emit('video_action', { roomId, action: 'request_sync' });
        setTimeout(() => setIsSyncing(false), 3000);
    };

    const handleForceSync = () => {
        socket.emit('video_action', { roomId, action: 'request_sync' });
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (!inputMsg.trim()) return;
        const msgData = {
            id: createClientEventId(),
            roomId,
            text: inputMsg.trim(),
            user: { ...currentUser, isHost },
        };
        socket.emit('send_message', msgData);
        setMessages((prev) => [...prev, { ...msgData, isMe: true }]);
        setInputMsg('');
    };

    const handleSendReaction = useCallback((emoji) => {
        const now = Date.now();
        if (now - lastReactionSentRef.current < 300) return;
        lastReactionSentRef.current = now;
        socket.emit('send_reaction', {
            id: createClientEventId(now),
            roomId,
            emoji,
            userName: currentUser.name,
            senderId: currentUser.id,
        });
    }, [roomId, currentUser.id, currentUser.name]);

    const handleDeleteMessage = (messageId) => {
        socket.emit('delete_message', { roomId, messageId });
    };

    const copyInviteLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedInvite(true);
            showToast('success', 'Đã sao chép link mời phòng xem chung!');
            setTimeout(() => setCopiedInvite(false), 2200);
        } catch {
            showToast('error', 'Không sao chép được link, hãy copy trực tiếp trên thanh địa chỉ.');
        }
    };

    const confirmEndRoom = () => {
        setConfirmEndOpen(false);
        let hostSecret;
        try {
            hostSecret = sessionStorage.getItem(`wp_host_secret_${roomId}`) || undefined;
            sessionStorage.removeItem(`wp_host_secret_${roomId}`);
        } catch { /* ignore */ }
        socket.emit('end_room', { roomId, userId: currentUser.id, hostSecret });
        navigate('/watch-party');
    };

    const onArtReady = useCallback((art) => {
        artInstanceRef.current = art;
        art.on('play', () => {
            if (isHostRef.current && !isRemoteUpdate.current) {
                socket.emit('video_action', { roomId, action: 'play', time: art.currentTime });
            }
        });
        art.on('pause', () => {
            if (isHostRef.current && !isRemoteUpdate.current) {
                socket.emit('video_action', { roomId, action: 'pause', time: art.currentTime });
            }
        });
        art.on('seek', (time) => {
            if (isHostRef.current && !isRemoteUpdate.current) {
                socket.emit('video_action', { roomId, action: 'seek', time });
            }
        });
        art.on('video:timeupdate', () => {
            if (isHostRef.current) setHostCurrentTime(art.currentTime);
        });
    }, [roomId]);

    if (joinError) {
        return (
            <div className="min-h-screen bg-transparent text-white flex items-center justify-center px-4 pt-20">
                <Helmet>
                    <title>Không thể vào phòng | Rạp Phim Chung</title>
                    <meta name="robots" content="noindex" />
                </Helmet>
                <div className="max-w-md w-full text-center bg-black/55 border border-white/10 rounded-3xl p-8 backdrop-blur-md shadow-2xl">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
                        <FaExclamationCircle size={24} />
                    </div>
                    <h1 className="text-xl font-black mb-2">Phòng chiếu không khả dụng</h1>
                    <p className="text-sm text-gray-300 mb-6">{joinError}</p>
                    <Link
                        to="/watch-party"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:brightness-110 text-white text-xs font-bold transition"
                    >
                        <FaArrowLeft size={11} /> Quay về Sảnh Rạp Phim
                    </Link>
                </div>
            </div>
        );
    }

    if (!isJoined) {
        return (
            <div className="w-full min-h-screen flex items-center justify-center bg-transparent">
                <div className="text-white flex flex-col items-center gap-3">
                    <FaSpinner className="animate-spin text-3xl text-[var(--accent)]" />
                    <span className="text-sm text-gray-300">Đang kết nối vào phòng...</span>
                </div>
            </div>
        );
    }

    const pageTitle = movie ? `Đang chiếu: ${movie.name} | Rạp Phim Chung` : `${roomName} (#${roomId}) | Rạp Phim Chung`;
    const pageDesc = movie
        ? `Tham gia phòng ${roomName} để xem ${movie.name} cùng bạn bè trên PhimVietHay.`
        : `Tham gia phòng xem chung ${roomName} (#${roomId}) trên PhimVietHay.`;
    const pageImage = movie ? `${IMG_URL}${movie.thumb_url}` : 'https://phimviethay.pages.dev/og-cover.png';

    return (
        <div className="w-full min-h-screen pt-20 sm:pt-24 pb-8 px-3 sm:px-6 font-sans bg-transparent text-white flex flex-col">
            <Helmet>
                <title>{pageTitle}</title>
                <meta name="description" content={pageDesc} />
                <meta property="og:title" content={pageTitle} />
                <meta property="og:description" content={pageDesc} />
                <meta property="og:image" content={pageImage} />
            </Helmet>

            {toast && (
                <div
                    role="status"
                    className={`fixed top-20 right-4 z-[300] flex items-center gap-3 px-4 py-3 rounded-xl border-l-4 backdrop-blur-md shadow-2xl animate-fade-in-down max-w-[90vw] ${
                        toast.type === 'success'
                            ? 'bg-emerald-950/95 border-emerald-500 text-white'
                            : 'bg-red-950/95 border-red-500 text-white'
                    }`}
                >
                    {toast.type === 'success' ? (
                        <FaCheckCircle className="text-emerald-400 shrink-0" />
                    ) : (
                        <FaExclamationCircle className="text-red-400 shrink-0" />
                    )}
                    <span className="text-xs font-semibold">{toast.message}</span>
                </div>
            )}

            {/* Modal xác nhận giải tán phòng */}
            {confirmEndOpen && createPortal(
                <div className="fixed inset-0 z-[20000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
                    <div className="bg-[#121217] border border-white/15 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl">
                        <h3 className="text-lg font-black text-white mb-2">Giải tán phòng chiếu?</h3>
                        <p className="text-xs text-gray-400 mb-5">
                            Mọi người đang xem trong phòng sẽ bị ngắt kết nối khỏi phòng này.
                        </p>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setConfirmEndOpen(false)}
                                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-gray-200 cursor-pointer"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                onClick={confirmEndRoom}
                                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
                            >
                                Giải tán ngay
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* HEADER THANH ĐIỀU KHIỂN PHÒNG */}
            <div className="max-w-[1500px] mx-auto w-full mb-4 flex flex-col lg:flex-row gap-3 justify-between items-stretch lg:items-center bg-black/45 backdrop-blur-xl border border-white/10 p-3 sm:px-4 rounded-2xl shadow-xl relative z-[50]">
                <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Link
                            to="/watch-party"
                            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition shrink-0"
                            title="Về Sảnh Rạp Phim"
                        >
                            <FaArrowLeft size={12} />
                        </Link>
                        <span className={`w-2.5 h-2.5 rounded-full animate-pulse shrink-0 ${isHost ? 'bg-emerald-400' : 'bg-[var(--accent)]'}`} />
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="font-black text-white text-sm sm:text-base truncate max-w-[180px] sm:max-w-[260px]">
                                    {roomName || `Phòng #${roomId}`}
                                </h1>
                                {isHost ? (
                                    <span className="bg-amber-500/20 text-amber-300 border border-amber-500/35 text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 shrink-0">
                                        <FaCrown size={9} /> Chủ phòng
                                    </span>
                                ) : (
                                    <span className="bg-white/10 text-gray-300 border border-white/10 text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0">
                                        Khách
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Nút hành động nhanh trên mobile */}
                    <div className="flex lg:hidden items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={copyInviteLink}
                            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer"
                        >
                            {copiedInvite ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                            <span>{copiedInvite ? 'Đã chép' : 'Mời'}</span>
                        </button>
                        {isHost && (
                            <button
                                type="button"
                                onClick={() => setConfirmEndOpen(true)}
                                className="inline-flex items-center gap-1 bg-red-600/20 hover:bg-red-600 border border-red-500/35 text-red-300 hover:text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                                title="Giải tán phòng"
                            >
                                <FaPowerOff />
                            </button>
                        )}
                    </div>
                </div>

                {/* Thanh tìm phim cho Host */}
                {isHost ? (
                    <div className="relative w-full lg:max-w-md z-[60]">
                        <div className="flex items-center bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 transition">
                            <FaSearch className="text-gray-400 mr-2.5 text-xs shrink-0" />
                            <input
                                type="text"
                                placeholder="Tìm & chọn phim để chiếu..."
                                value={searchQuery}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setSearchQuery(val);
                                    if (!val.trim()) {
                                        setSearchResults([]);
                                        setShowDropdown(false);
                                    }
                                }}
                                className="bg-transparent border-none text-xs sm:text-sm text-white focus:outline-none w-full placeholder-gray-500"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchQuery(''); setShowDropdown(false); }}
                                    className="text-gray-400 hover:text-white cursor-pointer p-1"
                                >
                                    <FaTimes size={12} />
                                </button>
                            )}
                        </div>

                        {showDropdown && searchResults.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-2 bg-[#0d111a]/95 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl max-h-80 overflow-y-auto custom-scrollbar">
                                {searchResults.map((item) => (
                                    <button
                                        key={item._id || item.slug}
                                        type="button"
                                        onClick={() => handleSelectMovie(item)}
                                        className="w-full text-left flex items-center gap-3 p-2.5 hover:bg-white/10 cursor-pointer transition border-b border-white/5 last:border-0"
                                    >
                                        <img
                                            src={`${IMG_URL}${item.thumb_url}`}
                                            alt={item.name}
                                            className="w-10 h-14 object-cover rounded-lg bg-white/5 shrink-0"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <h4 className="text-xs sm:text-sm font-bold text-white truncate">{item.name}</h4>
                                            <p className="text-[11px] text-gray-400 truncate">
                                                {item.origin_name} {item.year ? `• ${item.year}` : ''}
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="hidden lg:flex items-center gap-2 text-xs text-gray-400">
                        {movie ? (
                            <span>
                                Đang chiếu: <strong className="text-white">{movie.name}</strong>
                                {currentEpisode ? ` • ${currentEpisode.name}` : ''}
                            </span>
                        ) : (
                            <span>Đang chờ chủ phòng chọn phim...</span>
                        )}
                    </div>
                )}

                {/* Nút mời & giải tán (Desktop) */}
                <div className="hidden lg:flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={copyInviteLink}
                        className="flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 px-4 py-2 rounded-xl text-xs font-bold text-white transition cursor-pointer"
                    >
                        {copiedInvite ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                        <span>{copiedInvite ? 'Đã chép link mời' : `Mời bạn bè (#${roomId})`}</span>
                    </button>
                    {isHost && (
                        <button
                            type="button"
                            onClick={() => setConfirmEndOpen(true)}
                            className="flex items-center gap-1.5 bg-red-600/15 hover:bg-red-600 border border-red-500/35 text-red-300 hover:text-white px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                            <FaPowerOff size={11} /> Giải tán
                        </button>
                    )}
                </div>
            </div>

            {/* LƯỚI CHÍNH: PLAYER + CẢM XÚC + TẬP PHIM | CHAT */}
            <div className="max-w-[1500px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 flex-1">
                {/* CỘT TRÁI: PLAYER & CONTROLS */}
                <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-3 min-w-0">
                    <div className="aspect-video w-full bg-black rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 relative shadow-2xl">
                        {movie ? (
                            <>
                                {!isHost && !isReadyToWatch ? (
                                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                                        <div className="absolute inset-0 opacity-35 blur-xl pointer-events-none">
                                            <img src={`${IMG_URL}${movie.poster_url || movie.thumb_url}`} className="w-full h-full object-cover" alt="" />
                                        </div>
                                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent pointer-events-none" />
                                        <div className="relative z-10 text-center max-w-md flex flex-col items-center">
                                            <img
                                                src={`${IMG_URL}${movie.thumb_url}`}
                                                className="w-24 sm:w-28 aspect-[2/3] rounded-xl object-cover shadow-2xl border border-white/20 mb-4"
                                                alt={movie.name}
                                            />
                                            <h2 className="text-xl sm:text-2xl font-black text-white mb-1">{movie.name}</h2>
                                            <p className="text-gray-300 text-xs sm:text-sm mb-5">
                                                Chủ phòng đang phát phim. Bấm để đồng bộ vào rạp ngay!
                                            </p>
                                            {isSyncing ? (
                                                <button
                                                    type="button"
                                                    disabled
                                                    className="bg-white/10 text-white px-6 py-3 rounded-full font-bold text-sm inline-flex items-center gap-2.5 border border-white/15"
                                                >
                                                    <FaSpinner className="animate-spin" /> Đang đồng bộ...
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={handleJoinSession}
                                                    className="bg-[var(--accent)] hover:brightness-110 text-white px-7 py-3 rounded-full font-bold text-sm sm:text-base inline-flex items-center gap-2.5 transition shadow-xl cursor-pointer active:scale-95"
                                                >
                                                    <FaPlay size={12} /> Vào Rạp Ngay
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ) : resolvedStream.loading ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 text-gray-300">
                                        <FaSpinner className="animate-spin text-2xl text-[var(--accent)]" />
                                        <span className="text-xs">Đang chuẩn bị luồng phát...</span>
                                    </div>
                                ) : resolvedStream.isEmbed && resolvedStream.url ? (
                                    <div className="relative w-full h-full">
                                        <iframe
                                            key={resolvedStream.url}
                                            src={resolvedStream.url}
                                            className="w-full h-full border-0"
                                            allowFullScreen
                                            allow="autoplay; encrypted-media; picture-in-picture"
                                            title={movie.name}
                                        />
                                        <span className="pointer-events-none absolute top-3 left-3 bg-black/75 border border-white/15 text-[10px] text-amber-300 font-semibold px-2.5 py-1 rounded-full">
                                            Nguồn dự phòng (iframe)
                                        </span>
                                    </div>
                                ) : resolvedStream.url ? (
                                    <WatchPartyPlayer
                                        key={`${currentEpisode?.slug}_${resolvedStream.url}`}
                                        movieSlug={movie.slug}
                                        episodes={activeServerEpisodes}
                                        currentEp={currentEpisode}
                                        currentServerIndex={currentServerIndex}
                                        hasNextEp={hasNextEp}
                                        onNextEp={handleNextEp}
                                        onEpChange={handleSwitchEpisode}
                                        onArtReady={onArtReady}
                                        isGuest={!isHost}
                                        startTime={initialTime}
                                        hostCurrentTime={hostCurrentTime}
                                        onSyncClick={handleForceSync}
                                        isHostPaused={isHostPaused}
                                        subtitles={resolvedStream.subtitles}
                                        floatingReactions={floatingReactions}
                                        onFatalStreamError={handleFatalStreamError}
                                        option={{ id: currentEpisode?.slug || movie.slug, url: resolvedStream.url, autoplay: true }}
                                        style={{ width: '100%', height: '100%' }}
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400 p-4 text-center">
                                        <FaFilm className="text-3xl text-gray-600" />
                                        <p className="text-xs sm:text-sm">Tập phim này chưa có nguồn phát khả dụng.</p>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 bg-black/60">
                                <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mb-4">
                                    <FaPlay className="text-white/25 text-2xl ml-1" />
                                </div>
                                <h2 className="text-lg sm:text-xl font-black text-white mb-1">Phòng chiếu đang trống</h2>
                                <p className="text-gray-400 text-xs sm:text-sm max-w-xs">
                                    {isHost
                                        ? 'Dùng ô tìm kiếm ở trên để chọn phim bắt đầu buổi xem chung.'
                                        : 'Chủ phòng đang chọn phim, vui lòng đợi trong giây lát...'}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* THANH THẢ CẢM XÚC NHANH + CHỌN TẬP NHANH */}
                    <div className="bg-black/45 backdrop-blur-md border border-white/10 rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mr-1">
                                Thả cảm xúc:
                            </span>
                            {QUICK_REACTIONS.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => handleSendReaction(emoji)}
                                    className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 hover:scale-110 active:scale-95 transition flex items-center justify-center text-lg cursor-pointer"
                                    title={`Gửi cảm xúc ${emoji}`}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>

                        {movie && (
                            <div className="flex items-center gap-2 text-xs text-gray-300 min-w-0">
                                <FaFilm className="text-[var(--accent)] shrink-0" />
                                <span className="font-bold text-white truncate max-w-[200px]">{movie.name}</span>
                                {currentEpisode && (
                                    <span className="px-2 py-0.5 rounded-md bg-[var(--accent)]/20 border border-[var(--accent)]/35 text-[var(--accent)] font-bold shrink-0">
                                        {currentEpisode.name}
                                    </span>
                                )}
                                {!isHost && isReadyToWatch && !resolvedStream.isEmbed && (
                                    <button
                                        type="button"
                                        onClick={handleForceSync}
                                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-white cursor-pointer shrink-0"
                                    >
                                        Đồng bộ lại
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* BẢNG CHỌN SERVER & TẬP PHIM CHO CHỦ PHÒNG (dễ bấm trên Mobile & Desktop) */}
                    {isHost && movie && episodes.length > 0 && (
                        <div className="bg-black/45 backdrop-blur-md border border-white/10 rounded-2xl p-4 space-y-3">
                            {episodes.length > 1 && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1.5 mr-1">
                                        <FaServer size={11} /> Nguồn:
                                    </span>
                                    {episodes.map((sv, idx) => (
                                        <button
                                            key={sv.server_name || idx}
                                            type="button"
                                            onClick={() => handleSwitchServer(idx)}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                                currentServerIndex === idx
                                                    ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                                    : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                                            }`}
                                        >
                                            {sv.server_name || `Server #${idx + 1}`}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="max-h-36 overflow-y-auto custom-scrollbar pr-1">
                                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5">
                                    {activeServerEpisodes.map((ep) => {
                                        const active = ep.slug === currentEpisode?.slug;
                                        return (
                                            <button
                                                key={ep.slug}
                                                type="button"
                                                onClick={() => handleSwitchEpisode(ep)}
                                                className={`px-2 py-1.5 rounded-lg text-xs font-bold border truncate transition cursor-pointer ${
                                                    active
                                                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow'
                                                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:text-white'
                                                }`}
                                            >
                                                {ep.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* CỘT PHẢI: TRÒ CHUYỆN TRỰC TIẾP */}
                <div className="lg:col-span-4 xl:col-span-3 relative bg-black/45 backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-white/10 flex flex-col overflow-hidden shadow-xl h-[440px] lg:h-[calc(100vh-175px)] lg:min-h-[520px]">
                    <button
                        type="button"
                        onClick={() => setShowViewerList(!showViewerList)}
                        className="w-full px-4 py-3.5 border-b border-white/10 bg-black/30 flex items-center justify-between hover:bg-white/5 transition select-none cursor-pointer"
                    >
                        <div className="flex items-center gap-2 text-white font-bold text-xs sm:text-sm uppercase tracking-wider">
                            <FaUserFriends className="text-[var(--accent)]" />
                            <span>Trò chuyện</span>
                            <span className="text-gray-400 font-mono text-xs">({viewers.length})</span>
                        </div>
                        <span className="text-gray-400">
                            {showViewerList ? <FaChevronUp size={12} /> : <FaChevronDown size={12} />}
                        </span>
                    </button>

                    {showViewerList && <ViewerList viewers={viewers} onClose={() => setShowViewerList(false)} />}

                    <div
                        ref={messagesContainerRef}
                        className="flex-1 overflow-y-auto p-3.5 custom-scrollbar"
                    >
                        {messages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-gray-500 text-center px-4">
                                <FaUserFriends className="text-2xl mb-2 opacity-50" />
                                <p className="text-xs font-medium">Chưa có tin nhắn nào. Bắt đầu trò chuyện cùng mọi người!</p>
                            </div>
                        ) : (
                            messages.map((m, idx) => (
                                <ChatMessage
                                    key={m.id || idx}
                                    msg={m}
                                    isMe={m.isMe}
                                    isHost={isHost}
                                    onDelete={handleDeleteMessage}
                                />
                            ))
                        )}
                    </div>

                    <div className="p-3 bg-black/35 border-t border-white/10">
                        <form onSubmit={handleSendMessage} className="relative">
                            <input
                                type="text"
                                maxLength={500}
                                value={inputMsg}
                                onChange={(e) => setInputMsg(e.target.value)}
                                placeholder="Nhập tin nhắn..."
                                className="w-full bg-white/[0.05] border border-white/10 rounded-xl pl-3.5 pr-11 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-[var(--accent)] transition placeholder-gray-500"
                            />
                            <button
                                type="submit"
                                disabled={!inputMsg.trim()}
                                aria-label="Gửi tin nhắn"
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-[var(--accent)] hover:brightness-110 disabled:bg-white/10 disabled:text-gray-500 disabled:cursor-not-allowed text-white rounded-lg transition cursor-pointer"
                            >
                                <FaPaperPlane size={11} />
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WatchParty;
