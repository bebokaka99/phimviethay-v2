import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { FaTimes, FaPaperPlane, FaSpinner, FaEyeSlash, FaExpand, FaBellSlash, FaBell } from 'react-icons/fa';
import PetAvatar from './PetAvatar';
import DraggableWalkingPet from './DraggableWalkingPet';
import MoviePickCards from './MoviePickCards';
import { askCompanion, getMoodRecommendations } from '../../services/aiService';
import { getCurrentUser } from '../../services/authService';
import { useTheme } from '../../context/ThemeContext';
import { resolveCompanionConfig } from '../../config/companionPets';
import { calculateLevel } from '../../utils/levelUtils';
import { parseVttCues, getRecentSubtitleContext, inferEmotionFromCueText } from '../../utils/vttContext';

const WatchCompanion = ({
    movie,
    currentEpisode,
    isEmbedSource = false,
    subtitleUrl = '',
    playerShellRef,
}) => {
    const [user, setUser] = useState(() => getCurrentUser());
    const themeApi = useTheme();
    const companion = resolveCompanionConfig(themeApi?.theme);

    const userLevel = calculateLevel(user?.exp || 0).level;
    const petName = companion.petName;

    const [hidden, setHidden] = useState(false);
    const [focusMode, setFocusMode] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [isWatchingVideo, setIsWatchingVideo] = useState(false);
    const [petMood, setPetMood] = useState('idle_popcorn');
    const [bubbleText, setBubbleText] = useState('');
    const [quickReplies, setQuickReplies] = useState([
        'Tóm tắt đoạn vừa xem',
        'Phim này hay ở điểm nào?',
        'Gợi ý phim khác cùng vibe',
    ]);
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [loading, setLoading] = useState(false);
    const [fullscreenHost, setFullscreenHost] = useState(null);

    const cuesRef = useRef([]);
    const currentTimeRef = useRef(0);
    const isPlayingRef = useRef(false);
    const lastPauseReactAtRef = useRef(0);
    const pauseTimerRef = useRef(null);
    const sleepyTimerRef = useRef(null);
    const bubbleTimerRef = useRef(null);
    const focusModeRef = useRef(focusMode);

    useEffect(() => {
        const syncAuth = () => setUser(getCurrentUser());
        window.addEventListener('phimviethay:auth-changed', syncAuth);
        window.addEventListener('storage', syncAuth);
        return () => {
            window.removeEventListener('phimviethay:auth-changed', syncAuth);
            window.removeEventListener('storage', syncAuth);
        };
    }, []);

    useEffect(() => {
        focusModeRef.current = focusMode;
    }, [focusMode]);

    const showTransientBubble = useCallback((text, durationMs = 7000) => {
        if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
        setBubbleText(text);
        if (durationMs > 0) {
            bubbleTimerRef.current = setTimeout(() => setBubbleText(''), durationMs);
        }
    }, []);

    // Nạp phụ đề .vtt để đọc ngữ cảnh không spoil (Nguồn chính)
    useEffect(() => {
        cuesRef.current = [];
        if (!subtitleUrl || isEmbedSource) return undefined;
        let cancelled = false;
        fetch(subtitleUrl)
            .then((r) => (r.ok ? r.text() : ''))
            .then((txt) => {
                if (!cancelled && txt) {
                    cuesRef.current = parseVttCues(txt);
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [subtitleUrl, isEmbedSource]);

    // Portal Pet vào container Fullscreen
    useEffect(() => {
        const updateFsHost = () => {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
            if (!fsEl || fsEl.tagName === 'IFRAME') {
                setFullscreenHost(null);
                return;
            }
            setFullscreenHost(fsEl);
        };
        document.addEventListener('fullscreenchange', updateFsHost);
        document.addEventListener('webkitfullscreenchange', updateFsHost);
        return () => {
            document.removeEventListener('fullscreenchange', updateFsHost);
            document.removeEventListener('webkitfullscreenchange', updateFsHost);
        };
    }, []);

    const callCompanionAi = useCallback(async ({ mode, question = '', showInChat = true }) => {
        if (!movie || !user || !companion.enabled) return;
        setLoading(true);
        setPetMood('talking');
        try {
            const recentSubtitles = getRecentSubtitleContext(cuesRef.current, currentTimeRef.current);
            const res = await askCompanion({
                mode,
                movieSlug: movie.slug,
                movieName: movie.name,
                episodeName: currentEpisode?.name || '',
                currentTime: currentTimeRef.current,
                recentSubtitles,
                categories: Array.isArray(movie.category) ? movie.category.map((c) => c.name) : [],
                overview: movie.content || '',
                question,
                isEmbed: isEmbedSource,
            });
            const reply = res?.reply || `${petName} vẫn đang ngồi xem chung với bạn đây!`;
            setPetMood(res?.petMood || 'talking');
            if (Array.isArray(res?.quickReplies) && res.quickReplies.length > 0) {
                setQuickReplies(res.quickReplies);
            }
            if (showInChat) {
                setMessages((prev) => [...prev.slice(-12), { role: 'ai', text: reply }]);
            } else {
                showTransientBubble(reply, 9000);
            }
        } catch {
            if (showInChat) {
                setMessages((prev) => [...prev.slice(-12), { role: 'ai', text: `${petName} hơi mất tập trung xíu, bạn hỏi lại nha!` }]);
            }
        } finally {
            setLoading(false);
        }
    }, [movie, currentEpisode?.name, isEmbedSource, showTransientBubble, user, companion.enabled, petName]);

    // Nguồn C (iframe): tự quay lưng hướng màn hình xem phim sau 3s (không chạy khi mở chat)
    useEffect(() => {
        if (!user || !companion.enabled || !isEmbedSource || !movie?.slug) return undefined;
        setIsWatchingVideo(false);
        const timer = setTimeout(() => {
            setIsWatchingVideo(true);
        }, 3000);
        return () => clearTimeout(timer);
    }, [user, companion.enabled, isEmbedSource, movie?.slug, currentEpisode?.slug]);

    // Đồng bộ Play / Pause / Ended / Time với Nguồn chính (#rp-player / JWPlayer)
    useEffect(() => {
        if (!user || !companion.enabled || isEmbedSource || !movie?.slug) return undefined;

        let mounted = true;
        let boundPlayer = null;
        let lastCueEmotionCheck = 0;

        const clearPauseTimers = () => {
            if (pauseTimerRef.current) { clearTimeout(pauseTimerRef.current); pauseTimerRef.current = null; }
            if (sleepyTimerRef.current) { clearTimeout(sleepyTimerRef.current); sleepyTimerRef.current = null; }
        };

        const onPlay = () => {
            if (!mounted) return;
            isPlayingRef.current = true;
            setIsWatchingVideo(true); // Quay lưng xem phim cùng user!
            clearPauseTimers();
            setBubbleText('');
            setPetMood('idle_popcorn');
        };

        const onPause = () => {
            if (!mounted) return;
            isPlayingRef.current = false;
            setIsWatchingVideo(false); // Quay mặt về phía user!
            clearPauseTimers();
            setPetMood('curious_pause');

            pauseTimerRef.current = setTimeout(() => {
                if (!mounted || isPlayingRef.current || focusModeRef.current) return;
                const now = Date.now();
                if (currentTimeRef.current > 5 && now - lastPauseReactAtRef.current > 45000) {
                    lastPauseReactAtRef.current = now;
                    callCompanionAi({ mode: 'pause_react', showInChat: false });
                } else if (currentTimeRef.current > 5) {
                    showTransientBubble(`Đang tạm dừng ha? Bấm ${petName} nếu cần tóm tắt hoặc đổi phim nha!`, 6000);
                }
            }, 2500);

            sleepyTimerRef.current = setTimeout(() => {
                if (!mounted || isPlayingRef.current) return;
                setPetMood('sleepy');
            }, 60000);
        };

        const onComplete = () => {
            if (!mounted) return;
            isPlayingRef.current = false;
            setIsWatchingVideo(false);
            clearPauseTimers();
            setPetMood('excited');
            if (!focusModeRef.current) {
                callCompanionAi({ mode: 'ending_chat', showInChat: false });
            }
        };

        const onTime = (ev) => {
            if (!mounted) return;
            const pos = Number(ev?.position ?? 0);
            if (Number.isFinite(pos)) currentTimeRef.current = pos;

            const now = Date.now();
            if (now - lastCueEmotionCheck > 3000 && cuesRef.current.length > 0 && isPlayingRef.current) {
                lastCueEmotionCheck = now;
                const recent = getRecentSubtitleContext(cuesRef.current, pos, 10, 3);
                const inferred = inferEmotionFromCueText(recent);
                setPetMood(inferred || 'idle_popcorn');
            }
        };

        const attachTimer = setInterval(() => {
            if (!mounted) return;
            try {
                const jw = window.jwplayer && window.jwplayer('player');
                if (jw && typeof jw.on === 'function' && typeof jw.getState === 'function') {
                    clearInterval(attachTimer);
                    boundPlayer = jw;
                    const initialState = String(jw.getState() || '').toLowerCase();
                    if (initialState === 'playing' || initialState === 'buffering') {
                        onPlay();
                    }
                    jw.on('play', onPlay);
                    jw.on('pause', onPause);
                    jw.on('complete', onComplete);
                    jw.on('time', onTime);
                }
            } catch {
                // Đợi JWPlayer sẵn sàng
            }
        }, 500);

        return () => {
            mounted = false;
            clearInterval(attachTimer);
            clearPauseTimers();
            try {
                if (boundPlayer && typeof boundPlayer.off === 'function') {
                    boundPlayer.off('play', onPlay);
                    boundPlayer.off('pause', onPause);
                    boundPlayer.off('complete', onComplete);
                    boundPlayer.off('time', onTime);
                }
            } catch { /* ignore */ }
        };
    }, [user, companion.enabled, isEmbedSource, movie?.slug, currentEpisode?.slug, callCompanionAi, showTransientBubble, petName]);

    // Lời chào khi vào phim
    useEffect(() => {
        if (!movie?.name || !user || !companion.enabled) return;
        setMessages([
            {
                role: 'ai',
                text: isEmbedSource
                    ? `${petName} đang xem "${movie.name}" (Nguồn dự phòng) cùng bạn! Vì nguồn này chạy iframe ngoài nên bạn cứ bấm vào ${petName} bất cứ lúc nào muốn hỏi hay tìm phim mới nha.`
                    : `${petName} ngồi đây xem "${movie.name}"${currentEpisode?.name ? ` • Tập ${currentEpisode.name}` : ''} chung với bạn nhé! Khi phim chạy ${petName} sẽ quay lên màn hình xem cùng, lúc Pause nhớ hỏi ${petName} nha.`,
            },
        ]);
    }, [movie?.slug, movie?.name, currentEpisode?.slug, currentEpisode?.name, isEmbedSource, petName, user, companion.enabled]);

    const handleSendQuestion = async (textOverride) => {
        const text = (textOverride !== undefined ? textOverride : inputText).trim();
        if (!text || loading) return;
        if (textOverride === undefined) setInputText('');

        setMessages((prev) => [...prev.slice(-12), { role: 'user', text }]);

        if (/gợi ý|đề xuất|tìm phim|phim gì|xem gì|phim khác|tương tự|cùng vibe/i.test(text)) {
            setLoading(true);
            setPetMood('talking');
            try {
                const rec = await getMoodRecommendations({
                    mood: 'surprise',
                    message: `${movie?.name || ''} ${text}`,
                });
                setMessages((prev) => [
                    ...prev.slice(-12),
                    {
                        role: 'ai',
                        text: rec?.greeting || `Mấy phim này hợp gu bạn lắm nè:`,
                        picks: Array.isArray(rec?.picks) ? rec.picks : [],
                    },
                ]);
                setPetMood('excited');
            } catch {
                setMessages((prev) => [...prev.slice(-12), { role: 'ai', text: `Chưa lấy được danh sách gợi ý, bạn thử lại nha!` }]);
            } finally {
                setLoading(false);
            }
            return;
        }

        const mode = /tóm tắt/i.test(text) ? 'recap' : 'qa';
        await callCompanionAi({ mode, question: text, showInChat: true });
    };

    const handleWrapperFullscreen = () => {
        const el = playerShellRef?.current;
        if (!el) return;
        if (document.fullscreenElement) {
            document.exitFullscreen?.();
        } else {
            el.requestFullscreen?.();
        }
    };

    // Chỉ user đăng nhập & bật thú cưng trong Profile mới sử dụng được
    if (!user || !companion.enabled) {
        return null;
    }

    if (hidden) {
        return (
            <button
                type="button"
                onClick={() => setHidden(false)}
                className="fixed bottom-4 right-4 z-[80] px-3 py-1.5 rounded-full bg-[#111]/75 backdrop-blur-xl border border-white/15 text-[11px] font-bold text-gray-200 hover:text-white hover:bg-white/15 shadow-lg cursor-pointer"
            >
                Hiện {petName}
            </button>
        );
    }

    // Tư thế: Khi đang xem phim & KHÔNG mở chat -> quay lưng 180° hướng màn hình!
    // Khi Pause / chưa phát / mở chat -> quay mặt 4 chân nhìn về phía người dùng!
    const currentPose = isWatchingVideo && !chatOpen ? 'watching' : 'front';

    const petWidget = (
        <DraggableWalkingPet
            species={companion.petType}
            mood={chatOpen ? 'talking' : petMood}
            pose={currentPose}
            level={userLevel}
            size={84}
            canWalk={!fullscreenHost && currentPose !== 'watching'}
            pauseWalk={chatOpen || currentPose === 'watching'}
            containedFullscreen={Boolean(fullscreenHost)}
            onPetClick={() => { setChatOpen((v) => !v); setBubbleText(''); }}
            onDropLanded={() => showTransientBubble(`Á! ${petName} té nhẹ rồi nè~ 💫`, 2500)}
            petAriaLabel={`Trò chuyện với ${petName}`}
            petTitle={`${petName} (${companion.meta.label}) — bấm hoặc kéo thả`}
            panelOpen={chatOpen}
            renderBubble={() => (
                bubbleText ? (
                    <div className="max-w-[260px] bg-[#111]/70 backdrop-blur-2xl border border-white/10 text-xs text-gray-100 px-3 py-2.5 rounded-2xl shadow-2xl flex items-start gap-2">
                        <button
                            type="button"
                            onClick={() => { setChatOpen(true); setBubbleText(''); }}
                            className="text-left leading-relaxed hover:text-amber-300 transition cursor-pointer flex-1"
                        >
                            {bubbleText}
                        </button>
                        <button
                            type="button"
                            onClick={() => setBubbleText('')}
                            aria-label="Đóng gợi ý"
                            className="text-gray-400 hover:text-white cursor-pointer shrink-0 mt-0.5"
                        >
                            <FaTimes size={10} />
                        </button>
                    </div>
                ) : null
            )}
            renderPanel={() => (
                <div className="w-[325px] sm:w-[365px] max-w-[calc(100vw-24px)] bg-[#111]/60 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up">
                    {/* Header giống User Dropdown */}
                    <div className="p-3.5 flex items-center justify-between gap-2 border-b border-white/10">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <PetAvatar species={companion.petType} pose="front" mood={petMood} level={userLevel} size={40} className="shrink-0" />
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">
                                    {petName} • {isEmbedSource ? 'Chế độ Nhẹ' : 'Đồng bộ phim'}
                                </p>
                                <p className="text-[10px] text-amber-300/90 truncate">
                                    {movie?.name} {currentEpisode?.name ? `• Tập ${currentEpisode.name}` : ''}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={() => setFocusMode((v) => !v)}
                                title={focusMode ? 'Đang tắt tự hiện thoại lúc Pause' : 'Bật chế độ tập trung (tắt thoại tự hiện)'}
                                className={`p-1.5 rounded-xl text-xs transition cursor-pointer ${
                                    focusMode ? 'bg-amber-500/20 text-amber-300' : 'text-gray-400 hover:text-white hover:bg-white/10'
                                }`}
                            >
                                {focusMode ? <FaBellSlash size={12} /> : <FaBell size={12} />}
                            </button>
                            {isEmbedSource && playerShellRef?.current && (
                                <button
                                    type="button"
                                    onClick={handleWrapperFullscreen}
                                    title={`Toàn màn hình kèm ${petName}`}
                                    className="p-1.5 rounded-xl text-xs text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                                >
                                    <FaExpand size={11} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setHidden(true)}
                                title={`Ẩn ${petName}`}
                                className="p-1.5 rounded-xl text-xs text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                            >
                                <FaEyeSlash size={12} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setChatOpen(false)}
                                aria-label="Thu gọn chat"
                                className="p-1.5 rounded-xl text-xs text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                            >
                                <FaTimes size={12} />
                            </button>
                        </div>
                    </div>

                    {/* Body */}
                    <div className="p-3 space-y-2.5 max-h-[300px] overflow-y-auto custom-scrollbar text-xs">
                        {messages.map((m, idx) => (
                            <div key={idx} className="space-y-1.5">
                                <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div
                                        className={`max-w-[85%] px-3 py-2 rounded-xl leading-relaxed ${
                                            m.role === 'user'
                                                ? 'bg-red-600/25 border border-red-500/40 text-white'
                                                : 'bg-white/5 text-gray-200'
                                        }`}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                                {m.picks?.length > 0 && (
                                    <MoviePickCards picks={m.picks} onSelect={() => setChatOpen(false)} />
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="flex items-center gap-1.5 text-amber-300 text-[11px]">
                                <FaSpinner className="animate-spin" /> {petName} đang nghĩ...
                            </div>
                        )}
                    </div>

                    <div className="px-3 pb-2 flex flex-wrap gap-1">
                        {quickReplies.map((q) => (
                            <button
                                key={q}
                                type="button"
                                disabled={loading}
                                onClick={() => handleSendQuestion(q)}
                                className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-gray-300 hover:text-white transition cursor-pointer"
                            >
                                {q}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => { e.preventDefault(); handleSendQuestion(); }}
                        className="p-2.5 border-t border-white/10 flex items-center gap-2"
                    >
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={`Hỏi ${petName} về cảnh vừa xem hoặc tìm phim...`}
                            maxLength={250}
                            className="flex-1 bg-white/5 border border-white/10 focus:border-white/30 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-gray-400 outline-none"
                        />
                        <button
                            type="submit"
                            disabled={loading || !inputText.trim()}
                            aria-label={`Gửi tin nhắn cho ${petName}`}
                            className="p-2 rounded-xl bg-red-600/80 hover:bg-red-600 disabled:opacity-40 text-white text-xs transition cursor-pointer"
                        >
                            <FaPaperPlane size={11} />
                        </button>
                    </form>
                </div>
            )}
        />
    );

    return fullscreenHost ? createPortal(petWidget, fullscreenHost) : petWidget;
};

export default WatchCompanion;
