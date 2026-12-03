import React, { useEffect, useRef, useState } from 'react';
import Artplayer from 'artplayer';
import Hls from 'hls.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaList, FaStepForward, FaForward, FaPause, FaLock, FaTimes } from 'react-icons/fa';
import { MdReplay10, MdForward10 } from 'react-icons/md';

import { getCurrentUser } from '../../services/authService';
import { forceIntroData } from '../../services/adminService';
import { getEpisodeIntelligence } from '../../services/analyticsService';

const STYLES = `
    .art-panel-drawer { transition: right 0.3s ease; }
    @media (max-width: 768px) {
        .art-control-rewind-10, .art-control-forward-10 { display: none !important; }
    }
    .animate-in { animation: slideInRight 0.5s ease-out forwards; }
    @keyframes wpFloatUp {
        0% { opacity: 0; transform: translateY(12px) scale(0.7); }
        18% { opacity: 1; transform: translateY(-10px) scale(1.1); }
        100% { opacity: 0; transform: translateY(-165px) scale(0.95); }
    }
    .wp-reaction-bubble {
        animation: wpFloatUp 2.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    /* GUEST MODE */
    .art-guest-mode .art-control-progress,
    .art-guest-mode .art-control-time,
    .art-guest-mode .art-control-rewind-10,
    .art-guest-mode .art-control-forward-10,
    .art-guest-mode .art-control-skip-intro { display: none !important; }
    .art-guest-mode .art-bottom { background: linear-gradient(transparent, rgba(0,0,0,0.8)) !important; }
    /* LIVE BADGE */
    .wp-live-badge { display: flex; align-items: center; height: 100%; padding: 0 10px; cursor: default; font-weight: 700; font-size: 13px; transition: all 0.2s; }
    .wp-live-dot { width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; transition: background-color 0.3s; }
    .wp-live-badge.is-live { color: #fff; pointer-events: none; }
    .wp-live-badge.is-live .wp-live-dot { background-color: #22c55e; }
    .wp-live-badge.is-behind { color: #e5e7eb; cursor: pointer; pointer-events: auto; }
    .wp-live-badge.is-behind .wp-live-dot { background-color: #f59e0b; }
    .wp-live-badge.is-behind:hover { color: #fff; }
    .wp-live-badge.is-behind:hover .wp-live-dot { background-color: #ef4444; }
`;

const WatchPartyPlayer = ({
    movieSlug, option, style, episodes = [], currentEp,
    onEpChange, currentServerIndex, onNextEp, hasNextEp,
    onArtReady, isGuest = false, startTime = 0, hostCurrentTime = 0,
    onSyncClick, isHostPaused = false, subtitles = [], floatingReactions = [],
    onFatalStreamError,
}) => {
    const artRef = useRef(null);
    const playerRef = useRef(null);
    const hostTimeRef = useRef(0);
    const lastPacketTimeRef = useRef(0);
    const onSyncClickRef = useRef(null);
    const onFatalStreamErrorRef = useRef(onFatalStreamError);
    const isHostPausedRef = useRef(isHostPaused);

    useEffect(() => {
        hostTimeRef.current = hostCurrentTime;
        lastPacketTimeRef.current = Date.now();
    }, [hostCurrentTime]);

    useEffect(() => { onSyncClickRef.current = onSyncClick; }, [onSyncClick]);
    useEffect(() => { onFatalStreamErrorRef.current = onFatalStreamError; }, [onFatalStreamError]);

    useEffect(() => {
        isHostPausedRef.current = isHostPaused;
        if (isGuest && isHostPaused && playerRef.current) {
            playerRef.current.pause();
        }
    }, [isHostPaused, isGuest]);

    const [showAutoNext, setShowAutoNext] = useState(false);
    const [nextCount, setNextCount] = useState(0);
    const [autoNextWindow, setAutoNextWindow] = useState(90);
    const [autoNextPauseState, setAutoNextPauseState] = useState(null); // null | 'paused' | 'buffering'
    const [showSmartSkip, setShowSmartSkip] = useState(false);
    const [user] = useState(() => getCurrentUser());
    const introDataRef = useRef(null);
    const [tempStart, setTempStart] = useState(null);
    const isAutoNextDismissed = useRef(false);
    const isIntroDismissed = useRef(false);
    const episodesRef = useRef(episodes);
    const onNextEpRef = useRef(onNextEp);
    const onEpChangeRef = useRef(onEpChange);
    const isGuestRef = useRef(isGuest);

    useEffect(() => { episodesRef.current = episodes; }, [episodes]);
    useEffect(() => { onNextEpRef.current = onNextEp; }, [onNextEp]);
    useEffect(() => { onEpChangeRef.current = onEpChange; }, [onEpChange]);
    useEffect(() => { isGuestRef.current = isGuest; }, [isGuest]);

    useEffect(() => {
        introDataRef.current = null;
        isAutoNextDismissed.current = false;
        isIntroDismissed.current = false;
        queueMicrotask(() => {
            setShowSmartSkip(false);
            setShowAutoNext(false);
            setNextCount(0);
            setAutoNextWindow(90);
            setAutoNextPauseState(null);
        });
        if (movieSlug && currentEp?.slug) {
            getEpisodeIntelligence(movieSlug, currentEp.slug).then((data) => {
                if (data) introDataRef.current = data;
            });
        }
    }, [movieSlug, currentEp]);

    const checkTimeUpdate = (art, stateOverride) => {
        const currentTime = art.currentTime || 0;
        const duration = art.duration || 0;
        const intro = introDataRef.current;
        let shouldShowSkip = false;
        if (intro && intro.intro_end && !isIntroDismissed.current) {
            if (currentTime >= intro.intro_start && currentTime < intro.intro_end) shouldShowSkip = true;
        }
        setShowSmartSkip((prev) => (prev !== shouldShowSkip ? shouldShowSkip : prev));

        if (isAutoNextDismissed.current || !hasNextEp || !Number.isFinite(duration) || duration <= 0) {
            setShowAutoNext(false);
            setAutoNextPauseState(null);
            return;
        }
        const creditsStart = intro?.credits_start || (duration > 105 ? duration - 90 : null);
        const isEnding = Boolean(creditsStart !== null && currentTime >= creditsStart);
        if (isEnding) {
            const windowSec = Math.max(1, Math.round(duration - creditsStart));
            const rawRemaining = Math.max(0, duration - currentTime);
            const remaining = Math.max(0, Math.ceil(rawRemaining));
            const video = art.video;
            const isPaused = stateOverride === 'paused' || Boolean(video?.paused);
            const isBuffering = stateOverride === 'buffering' || (!isPaused && video && video.readyState < 3 && !video.ended);
            const pauseReason = isPaused ? 'paused' : (isBuffering ? 'buffering' : null);

            setAutoNextWindow(windowSec);
            setShowAutoNext(true);
            setNextCount(remaining);
            setAutoNextPauseState(pauseReason);

            if (!pauseReason && (rawRemaining <= 0.5 || video?.ended) && onNextEpRef.current && !isGuestRef.current) {
                onNextEpRef.current();
            }
        } else {
            setShowAutoNext(false);
            setAutoNextPauseState(null);
        }
    };

    // Admin Shortcuts
    useEffect(() => {
        if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) return;
        const handleKeyDown = async (e) => {
            const art = playerRef.current;
            if (!art) return;
            if (e.altKey && e.key.toLowerCase() === 'i') {
                e.preventDefault();
                setTempStart(art.currentTime);
                art.notice.show = `Start Intro: ${art.currentTime.toFixed(1)}s`;
            }
            if (e.altKey && e.key.toLowerCase() === 'o') {
                e.preventDefault();
                const start = tempStart || 0;
                const end = art.currentTime;
                try {
                    await forceIntroData({
                        movie_slug: movieSlug,
                        episode_slug: currentEp?.slug,
                        intro_start: Math.round(start),
                        intro_end: Math.round(end),
                    });
                    art.notice.show = 'Đã lưu mốc Intro!';
                    introDataRef.current = { ...introDataRef.current, intro_start: start, intro_end: end };
                    isIntroDismissed.current = false;
                    checkTimeUpdate(art);
                } catch { /* bỏ qua */ }
            }
            if (e.altKey && e.key.toLowerCase() === 'c') {
                e.preventDefault();
                try {
                    await forceIntroData({
                        movie_slug: movieSlug,
                        episode_slug: currentEp?.slug,
                        credits_start: Math.round(art.currentTime),
                    });
                    art.notice.show = 'Đã lưu mốc Outro!';
                    introDataRef.current = { ...introDataRef.current, credits_start: art.currentTime };
                    isAutoNextDismissed.current = false;
                    checkTimeUpdate(art);
                } catch { /* bỏ qua */ }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [user, tempStart, movieSlug, currentEp]);

    const handleSmartSkip = () => {
        const art = playerRef.current;
        const data = introDataRef.current;
        if (art && data?.intro_end) {
            art.currentTime = data.intro_end;
            art.play();
            setShowSmartSkip(false);
        }
    };

    const handleManualNext = (e) => {
        if (e) e.stopPropagation();
        if (isGuestRef.current) {
            if (playerRef.current) playerRef.current.notice.show = 'Chỉ chủ phòng mới được chuyển tập!';
            return;
        }
        if (hasNextEp && onNextEpRef.current) onNextEpRef.current();
    };

    // PLAYER INIT
    useEffect(() => {
        if (!option?.url || !artRef.current) return undefined;

        const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent')?.trim() || '#e50914';
        const firstSub = Array.isArray(subtitles) && subtitles.length > 0 ? subtitles[0] : null;

        const art = new Artplayer({
            ...option,
            container: artRef.current,
            url: option.url,
            type: option.url.includes('.m3u8') ? 'm3u8' : '',
            autoPlayback: false,
            autoplay: false,
            muted: false,
            fullscreen: true,
            fullscreenWeb: false,
            theme: accentColor,
            hotkey: !isGuest,
            mobile: { gesture: !isGuest, clickToPlay: true, lock: false },
            controls: [],
            ...(firstSub ? {
                subtitle: {
                    url: firstSub.file,
                    type: 'vtt',
                    encoding: 'utf-8',
                    style: { color: '#fff', fontSize: '18px' },
                },
            } : {}),
            customType: {
                m3u8: (video, url, instance) => {
                    if (Hls.isSupported()) {
                        const hls = new Hls({
                            manifestLoadingMaxRetry: 1,
                            levelLoadingMaxRetry: 1,
                            fragLoadingMaxRetry: 1,
                            fragLoadingRetryDelay: 400,
                        });
                        hls.on(Hls.Events.ERROR, (_, data) => {
                            if (data?.fatal && data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                                try { hls.destroy(); } catch { /* bỏ qua */ }
                                onFatalStreamErrorRef.current?.();
                            }
                        });
                        hls.loadSource(url);
                        hls.attachMedia(video);
                        instance.hls = hls;
                        instance.on('destroy', () => hls.destroy());
                    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                        video.src = url;
                    }
                },
            },
        });

        if (isGuest) art.template.$container.classList.add('art-guest-mode');
        if (onArtReady) onArtReady(art);

        if (!isGuest) {
            art.controls.add({
                name: 'rewind-10',
                position: 'left',
                index: 10,
                html: renderToStaticMarkup(<MdReplay10 size={22} />),
                click: () => { art.currentTime = Math.max(0, art.currentTime - 10); },
            });
            art.controls.add({
                name: 'forward-10',
                position: 'left',
                index: 11,
                html: renderToStaticMarkup(<MdForward10 size={22} />),
                click: () => { art.currentTime += 10; },
            });
            art.controls.add({
                name: 'skip-intro',
                position: 'right',
                index: 10,
                html: renderToStaticMarkup(<div className="p-1 text-white opacity-80 cursor-pointer art-control-skip-intro"><FaForward size={16} /></div>),
                click: () => { art.currentTime += 85; },
            });
        } else {
            art.controls.add({
                name: 'live-badge',
                position: 'right',
                index: 10,
                html: `<div class="wp-live-badge is-live"><div class="wp-live-dot"></div><span>TRỰC TIẾP</span></div>`,
                click: function () {
                    const timeSinceUpdate = (Date.now() - lastPacketTimeRef.current) / 1000;
                    const projectedHostTime = hostTimeRef.current + (isHostPausedRef.current ? 0 : timeSinceUpdate);
                    art.currentTime = projectedHostTime;
                    if (!isHostPausedRef.current) art.play();
                    art.notice.show = 'Đã đồng bộ lại với chủ phòng';
                    if (onSyncClickRef.current) onSyncClickRef.current();
                },
                style: { display: 'flex', marginRight: '10px' },
            });
        }

        art.controls.add({
            name: 'next-ep',
            position: 'left',
            index: 12,
            html: renderToStaticMarkup(<FaStepForward size={18} />),
            style: { opacity: hasNextEp ? 1 : 0.45 },
            click: (_art, e) => handleManualNext(e),
        });
        art.controls.add({
            name: 'ep-list',
            position: 'right',
            index: 20,
            html: renderToStaticMarkup(<FaList size={16} />),
            click: () => togglePanel('episode-panel'),
        });

        const togglePanel = (targetName) => {
            const p = art.layers[targetName];
            if (!p) return;
            const drawer = p.querySelector('.art-panel-drawer');
            if (p.style.display === 'none') {
                p.style.display = 'block';
                setTimeout(() => { drawer.style.right = '0'; }, 10);
            } else {
                drawer.style.right = '-100%';
                setTimeout(() => { p.style.display = 'none'; }, 300);
            }
        };

        const panelClass = 'art-panel-drawer absolute top-0 w-1/3 min-w-[200px] h-[calc(100%-48px)] bg-black/85 backdrop-blur-xl border-l border-white/10 shadow-2xl flex flex-col z-[200] rounded-bl-xl pointer-events-auto';
        art.layers.add({
            name: 'episode-panel',
            html: `<div id="ep" class="${panelClass}"><div class="p-4 border-b border-white/10 flex justify-between items-center text-white font-bold text-sm uppercase"><span>Danh Sách Tập</span><span class="close-panel cursor-pointer">✕</span></div><div id="episode-content" class="flex-1 overflow-y-auto p-2 custom-scrollbar"></div></div>`,
            style: { display: 'none', zIndex: 999, pointerEvents: 'none', inset: 0, position: 'absolute', right: '-100%' },
            mounted: ($el) => { $el.querySelector('.close-panel').onclick = () => togglePanel('episode-panel'); },
        });

        art.on('play', () => {
            if (isGuestRef.current && isHostPausedRef.current) {
                art.pause();
                art.notice.show = 'Chủ phòng đang tạm dừng phim!';
                return;
            }
            checkTimeUpdate(art, 'playing');
        });
        art.on('pause', () => checkTimeUpdate(art, 'paused'));
        art.on('video:waiting', () => checkTimeUpdate(art, 'buffering'));
        art.on('video:playing', () => checkTimeUpdate(art, 'playing'));
        art.on('video:timeupdate', () => checkTimeUpdate(art));
        art.on('seeked', () => checkTimeUpdate(art));
        art.on('video:ended', () => {
            if (!isAutoNextDismissed.current && hasNextEp && onNextEpRef.current && !isGuestRef.current) {
                onNextEpRef.current();
            }
        });

        art.on('ready', () => {
            if (startTime > 0) {
                art.currentTime = startTime;
                if (!isHostPausedRef.current) art.play().catch(() => { art.muted = true; });
                setTimeout(() => {
                    if (Math.abs(art.currentTime - startTime) > 3) art.currentTime = startTime;
                }, 1000);
            } else if (option.autoplay && !isHostPausedRef.current) {
                art.play().catch(() => { art.muted = true; });
            }
        });

        playerRef.current = art;
        return () => {
            art.destroy(false);
            playerRef.current = null;
        };
    }, [option.url, isGuest]);

    // Panel Events (dựng DOM an toàn bằng createElement + textContent, tránh XSS)
    useEffect(() => {
        const art = playerRef.current;
        if (!art) return;
        const container = art.layers['episode-panel']?.querySelector('#episode-content');
        if (!container) return;

        container.replaceChildren();
        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-4 gap-1.5';

        episodes.forEach((ep) => {
            const isActive = ep.slug === currentEp?.slug;
            const btn = document.createElement('div');
            btn.className = `p-2 rounded font-bold text-[10px] text-center cursor-pointer border transition-all ${
                isActive
                    ? 'bg-red-600 border-red-600 text-white shadow-md'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
            }`;
            btn.dataset.slug = ep.slug || '';
            btn.textContent = ep.name || '';
            btn.onclick = (e) => {
                e.stopPropagation();
                if (isGuestRef.current) {
                    art.notice.show = 'Chỉ chủ phòng mới được đổi tập!';
                    return;
                }
                const p = art.layers['episode-panel'];
                p.querySelector('.art-panel-drawer').style.right = '-100%';
                setTimeout(() => { p.style.display = 'none'; }, 300);
                const nextEp = episodesRef.current.find((epItem) => epItem.slug === btn.dataset.slug);
                if (nextEp && onEpChangeRef.current) onEpChangeRef.current(nextEp);
            };
            grid.appendChild(btn);
        });

        container.appendChild(grid);
    }, [episodes, currentServerIndex, currentEp, isGuest]);

    // Check drift time every second for Guest
    useEffect(() => {
        if (!isGuest || !playerRef.current) return undefined;
        const interval = setInterval(() => {
            const art = playerRef.current;
            if (!art || !art.playing) return;
            const badgeEl = art.template.$container.querySelector('.wp-live-badge');
            if (badgeEl) {
                const timeSinceUpdate = (Date.now() - lastPacketTimeRef.current) / 1000;
                const projectedHostTime = hostTimeRef.current + (isHostPausedRef.current ? 0 : timeSinceUpdate);
                const diff = Math.abs(art.currentTime - projectedHostTime);
                if (diff <= 5) {
                    badgeEl.className = 'wp-live-badge is-live';
                    const textSpan = badgeEl.querySelector('span');
                    if (textSpan) textSpan.textContent = 'TRỰC TIẾP';
                } else {
                    badgeEl.className = 'wp-live-badge is-behind';
                    const textSpan = badgeEl.querySelector('span');
                    if (textSpan) textSpan.textContent = `ĐỒNG BỘ (${Math.round(diff)}s)`;
                }
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [isGuest]);

    return (
        <div className="relative group overflow-hidden w-full h-full bg-black" style={style}>
            <style>{STYLES}</style>
            <div ref={artRef} className="w-full h-full" />

            {/* Floating Reaction Overlay inside player container */}
            {floatingReactions.length > 0 && (
                <div className="pointer-events-none absolute bottom-14 right-4 sm:right-6 w-28 h-48 z-[180] overflow-visible">
                    {floatingReactions.map((r) => (
                        <div
                            key={r.id}
                            className="wp-reaction-bubble absolute bottom-0 flex items-center gap-1"
                            style={{ right: `${r.offset ?? 8}px` }}
                        >
                            <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
                                {r.emoji}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {isGuest && isHostPaused && (
                <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/65 backdrop-blur-[2px] animate-fade-in pointer-events-auto cursor-not-allowed">
                    <div className="bg-black/80 border border-white/15 px-7 py-5 rounded-2xl flex flex-col items-center gap-2.5 shadow-2xl">
                        <div className="w-11 h-11 bg-[var(--accent)]/20 border border-[var(--accent)]/35 rounded-full flex items-center justify-center">
                            <FaPause className="text-[var(--accent)] text-lg animate-pulse" />
                        </div>
                        <h3 className="text-white font-bold text-base sm:text-lg">Phim đang tạm dừng</h3>
                        <p className="text-gray-400 text-xs flex items-center gap-1.5">
                            <FaLock size={10} /> Chờ chủ phòng phát tiếp
                        </p>
                    </div>
                </div>
            )}

            {showSmartSkip && (
                <div
                    onClick={isGuest ? undefined : handleSmartSkip}
                    className={`absolute bottom-20 right-4 z-[160] w-60 ${isGuest ? 'cursor-default opacity-80' : 'cursor-pointer'} group/skip animate-in pointer-events-auto`}
                >
                    <div className="bg-black/75 backdrop-blur-xl border border-white/15 rounded-xl overflow-hidden shadow-2xl">
                        <div className="p-3 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white group-hover/skip:bg-[var(--accent)] transition-colors">
                                <FaForward size={13} className="ml-0.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-[10px] text-white/60 font-black tracking-widest uppercase">Giới thiệu</div>
                                <div className="text-xs sm:text-sm text-white font-bold">{isGuest ? 'Tự động bỏ qua' : 'Bỏ qua ngay'}</div>
                            </div>
                            {!isGuest && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowSmartSkip(false);
                                        isIntroDismissed.current = true;
                                    }}
                                    className="p-1.5 text-white/40 hover:text-white cursor-pointer"
                                >
                                    <FaTimes size={12} />
                                </button>
                            )}
                        </div>
                        <div className="h-[2px] bg-white/10 w-full">
                            <div className="h-full bg-[var(--accent)] w-full opacity-75" />
                        </div>
                    </div>
                </div>
            )}

            {showAutoNext && (
                <div
                    onClick={handleManualNext}
                    className={`absolute bottom-20 right-4 z-[160] w-60 ${isGuest ? 'cursor-default' : 'cursor-pointer'} group/next animate-in pointer-events-auto`}
                >
                    <div className="bg-black/75 backdrop-blur-xl border border-white/15 rounded-xl overflow-hidden shadow-2xl">
                        <div className="p-3 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white group-hover/next:bg-[var(--accent)] transition-colors">
                                <FaStepForward size={13} className="ml-0.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-[10px] text-white/60 font-black tracking-widest uppercase">
                                    {autoNextPauseState === 'paused' ? (
                                        <span className="text-amber-400">Tạm dừng · còn {nextCount}s</span>
                                    ) : autoNextPauseState === 'buffering' ? (
                                        <span className="text-amber-400">Đang tải · còn {nextCount}s</span>
                                    ) : (
                                        <>Tập sau trong {nextCount}s</>
                                    )}
                                </div>
                                <div className="text-xs sm:text-sm text-white font-bold truncate">Tập tiếp theo</div>
                            </div>
                            {!isGuest && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowAutoNext(false);
                                        setAutoNextPauseState(null);
                                        isAutoNextDismissed.current = true;
                                    }}
                                    className="p-1.5 text-white/40 hover:text-white cursor-pointer"
                                >
                                    <FaTimes size={12} />
                                </button>
                            )}
                        </div>
                        <div className="h-[2px] bg-white/10 w-full">
                            <div
                                className={`h-full transition-[width] duration-300 ${autoNextPauseState ? 'bg-amber-400/80' : 'bg-[var(--accent)]'}`}
                                style={{ width: `${autoNextWindow > 0 ? Math.max(0, Math.min(100, (nextCount / autoNextWindow) * 100)) : 0}%` }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WatchPartyPlayer;
