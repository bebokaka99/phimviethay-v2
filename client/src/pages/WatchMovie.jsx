import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaPlay, FaList, FaLightbulb, FaStar, FaStepForward,
    FaArrowLeft, FaExpand, FaClock, FaGlobe, FaUsers, FaHeart,
    FaHome, FaAngleRight, FaSearch, FaArrowRight,
    FaSortAmountDown, FaSortAmountUp, FaTimes
} from 'react-icons/fa';

import CommentSection from '../components/comments/CommentSection';
import MovieCard from '../components/movies/MovieCard';
import { SECTION_THEMES } from '../components/movies/MovieRow';
import useOnScreen from '../hooks/useOnScreen';

// Lazy load: cac muc duoi chi fetch/render khi sap vao viewport.
const LAZY_OPTS = { rootMargin: '400px' };
// Danh sach tap chi render theo dot (tranh render 1 lan ca nghin nut).
const EP_PAGE = 100;
// Lay so tap tu ten tap ("1156", "Tập 12", ...) de sap xep / tim kiem.
const epNumber = (ep) => {
    const m = String(ep?.name ?? '').match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
};
// --- Trình phát riêng (24/11/2026): JWPlayer 8.9.3 + origin.js copy từ trang
// embed vsmov (client/public/jwplayer/), thay iframe vsmov trước đây. m3u8 +
// phụ đề lấy từ GET /api/extract-m3u8 theo link_embed của tập đang xem; key
// lấy từ GET /api/player-key (bắt buộc trước khi origin.js chạy — không key
// thì lỗi JW Player 100011). Đổi tập dùng jwplayer().load() (origin.js dùng
// load() để đổi nguồn, dòng 4091). Chi tiết: template-embed.html +
// swap-list.md trong ~/workspace/phimviethay-research/testplayer-copy-vsmov/.
// GHI CHÚ 22/11/2026: đã từng thử che watermark VSbet bằng miếng phủ blur và
// đè logo web lên logo VSmov (commit c356fa0/ac74d80/39aa4d1), nhưng user yêu
// cầu gỡ hết để về nguyên bản — overlay lệch vị trí khi khung phát rộng hơn
// và mất hoàn toàn khi xem toàn màn hình (iframe tự fullscreen).
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const JWPLAYER_JS = '/jwplayer/jwplayer.js';
const ORIGIN_JS = '/jwplayer/origin.js';
const PLAYER_CSS = '/jwplayer/player.css';
const BROADCAST_CSS = '/jwplayer/broadcast-player.css';
const JQUERY_JS = '/vendor/jquery.min.js';
const BOOTSTRAP_JS = '/vendor/bootstrap.bundle.min.js';
const FA_CSS = '/vendor/fontawesome/css/all.min.css';
const PLAYER_FONTS_CSS = '/vendor/fonts/player-fonts.css';

// Guard: player.css/broadcast-player.css là CSS của TRANG EMBED standalone
// nên có vài rule toàn cục (body height 100vh + overflow hidden = khóa cuộn
// trang; * user-select none; a trắng; body nền #000/font 14px; @media 640px
// khóa scroll + #rp-player 100dvh). Style này nạp SAU 2 file đó nên thắng và
// trả lại đúng giá trị của app trong client/src/index.css (body, ~dòng 85 —
// đồng bộ khi sửa index.css). Ngoài player (#rp-player) các rule của player
// giữ nguyên. Không nạp Bootstrap CSS (reboot + .container đè Tailwind); chỉ
// compat tối thiểu cho class Bootstrap mà origin.js dùng — xem mục [B].
const PLAYER_GUARD_CSS = `
html{height:auto !important;overflow:visible !important;-webkit-text-size-adjust:100% !important;scroll-behavior:auto !important}
body{height:auto !important;overflow-x:hidden !important;overflow-y:visible !important;background:transparent !important;color:var(--text) !important;font-size:var(--font-size-base) !important;font-family:'Inter',system-ui,-apple-system,sans-serif !important}
body :not(#rp-player):not(#rp-player *){-webkit-user-select:auto;user-select:auto}
#root a:not(#rp-player a){color:inherit !important;text-decoration:inherit !important}
#root a:not(#rp-player a):hover{color:inherit !important}
@media screen and (max-width:640px){html,body{height:auto !important;overflow-x:hidden !important;overflow-y:visible !important}#rp-player{height:auto !important;min-height:0 !important}}
/* [B] Compat tối thiểu cho Bootstrap (origin.js dùng data-bs-toggle dropdown /
tooltip + class d-none / dropdown-menu; .player-dm + .dropdown-item đã có
style trong 2 file CSS của player, chỉ thiếu display/position của Bootstrap) */
.d-none{display:none !important}
.dropdown-menu{position:absolute;z-index:1000;display:none}
.dropdown-menu.show{display:block}
.tooltip{position:absolute;z-index:1080;display:block;opacity:0;pointer-events:none}
.tooltip.show{opacity:.95}
.tooltip .tooltip-inner{max-width:200px;padding:.25rem .5rem;color:#fff;text-align:center;background-color:#000;border-radius:.25rem;font-size:.875rem}
.tooltip .tooltip-arrow{display:none}
/* Fix 1a (24/11/2026) — JW native caption: khi controls đang hiện, nâng vùng
caption lên 150px (100px mobile) để không đè control bar custom cao
~113px. CHỈ là phòng thủ: renderer mặc định của player KHÔNG phải JW
caption mà là overlay .bc-dual-subs (xem Fix 1b); JW caption chỉ xuất hiện
ở đường #sub-up (upload) / iOS native fullscreen fallback. Giữ cả 2 cơ chế
vì không xung đột. (Chú thích cũ nói "JW gốc chỉ nâng 60px" là SAI: bản
copy này đã có max-height 140px cho video::-webkit-media-text-track-container
khi controls hiện — player.css:2842.) */
.jwplayer.jw-state-playing:not(.jw-flag-user-inactive):not(.jw-flag-controls-hidden) .jw-captions,
.jwplayer:not(.jw-state-playing) .jw-captions,
.jwplayer.jw-flag-media-audio.jw-state-playing .jw-captions {
  max-height: calc(100% - 150px) !important;
}
@media screen and (max-width: 640px) {
  .jwplayer.jw-state-playing:not(.jw-flag-user-inactive):not(.jw-flag-controls-hidden) .jw-captions,
  .jwplayer:not(.jw-state-playing) .jw-captions,
  .jwplayer.jw-flag-media-audio.jw-state-playing .jw-captions {
    max-height: calc(100% - 100px) !important;
  }
}
/* Fix 1b (24/11/2026, sửa 24/11/2026 theo vị trí gốc vsmov) — sub ĐÈ control
bar, renderer THẬT là overlay riêng .bc-dual-subs (origin.js mặc định gọi
bcSetSingleSubtitleOverlay(true)). VỊ TRÍ = ĐÚNG VỊ TRÍ GỐC CỦA VSMOV (user
chốt 24/11/2026 ~19:16, sau khi xem ảnh kiểm chứng: sub phải nằm TRONG vùng
control bar, sát đáy player, không lơ lửng phía trên): bottom 14% desktop,
16% mobile/tablet (≤980px), 12% fullscreen — đúng các rule gốc trong
player.css:2497 (14%), :2813–2820 (16% ≤980px), :2670–2676 (12% FS).
ĐO THẬT player gốc (24/11/2026, phim hoc-tai-thi-ho): desktop player
877×493, controls hiện → bottom 69px = 14.0% (CSS compute 69.06px), sub
spanning 69–183px từ đáy; control bar cao 113px, progress/slider ở 76–92px,
nút bấm ở 20–60px (DƯỚI đáy sub 69px → không chồng nút); controls ẩn gốc
tụt về 8% (39px). Mobile 390×219 → bottom 35px = 16.0%, bar 58px, nút
18–54px. BỎ hướng cũ "đáy = chiều cao control bar + khe hở" (120px/66px,
đính chính ~17:56) vì đẩy sub lên cao, nhìn như nổi giữa video.
MỘT giá trị cho MỌI trạng thái (playing/paused/controls hiện/ẩn/menu mở) —
sub KHÔNG nhảy lên/xuống khi control bar hiện/ẩn, không tụt về 8% gốc
(player.css:2811) khi hết timeout không di chuột.
Selector kép (con .jwplayer + #rp-player) vì fullscreen có thể re-parent
overlay sang #rp-player (bcMountDualOverlayHost). */
/* Nâng nhẹ đáy phụ đề cửa sổ desktop lên 5% (thoáng hơn mép dưới), giữ mobile 16%
   và hạ fullscreen xuống ~6.5% để giống chuẩn phụ đề YouTube/Netflix hơn mà vẫn
   tránh đè thanh điều khiển khi hiện. */
.jwplayer .bc-dual-subs,
#rp-player .bc-dual-subs {
  bottom: 5% !important;
}
@media screen and (max-width: 980px) {
  .jwplayer .bc-dual-subs,
  #rp-player .bc-dual-subs {
    bottom: 16% !important;
  }
}
/* Fullscreen: hạ nhẹ so với 12% cũ, vẫn cộng safe-area-inset-bottom trên mobile. */
#rp-player:has(.jwplayer.jw-flag-fullscreen) .bc-dual-subs,
#rp-player:has(.jwplayer.bc-css-fs-player) .bc-dual-subs,
#rp-player:has(.jwplayer:fullscreen) .bc-dual-subs,
:fullscreen .bc-dual-subs {
  bottom: max(6.5%, env(safe-area-inset-bottom, 0px) + 4%) !important;
}
/* Fix 1d (24/11/2026) — z-order (đính chính user 24/11/2026: sub nằm DƯỚI
control bar + panel, KHÔNG vẽ đè lên nút nào — sub đè control bar chính là
lỗi 1 ban đầu). Overlay z-index 35 (player.css:2502) vẽ ĐÈ cả cây controlbar
(z 20, player.css:2301) vì cùng stacking context .jwplayer (container-type:
size); panel (z 1000) kẹt trong stacking context của controlbar nên chỉ hạ
overlay xuống dưới 20 mới đủ — tăng z-index panel KHÔNG có tác dụng. z 15:
vẫn trên video + mọi lớp JW khác trong .jwplayer (≤3, broadcast-player.css)
và dưới controlbar (20) ở mọi trạng thái; fullscreen cũng vậy (controlbar
FS 2147483640, panel FS 2147483646, player.css:2716–2730). Sub chỉ hiện ở
phần không bị panel che — đúng kiểu YouTube (panel mở bên phải, sub căn
giữa vẫn thấy). */
.jwplayer .bc-dual-subs,
#rp-player .bc-dual-subs {
  z-index: 15 !important;
}
/* Subtitle formatting: italic, bold, underline tags */
.bc-dual-subs .bc-dual-cue i,
.bc-dual-subs .bc-dual-cue em {
  font-style: italic !important;
}
.bc-dual-subs .bc-dual-cue b,
.bc-dual-subs .bc-dual-cue strong {
  font-weight: bold !important;
}
.bc-dual-subs .bc-dual-cue u {
  text-decoration: underline !important;
}
/* Player progress bar color customization */
.jwplayer .jw-progress,
.jwplayer.jw-skin-pom .jw-progress {
  background: var(--player-progress-color, var(--accent, #e50914)) !important;
}
/* Fix 2+4 (24/11/2026) — panel phụ đề/cài đặt là Bootstrap dropdown mở
xuống dưới rồi bị #rp-player{overflow:hidden} cắt; .player-dm gốc chỉ có
overflow:hidden (player.css:541) + .dm-sub có max-height:60vh nhưng KHÔNG
có overflow auto (player.css:3129) nên nội dung dài bị cắt không cuộn —
chỉ 2 cột ngôn ngữ (.sub-col, max-height 205px) tự cuộn, 3 hàng style
(Màu chữ / Màu nền / Độ trong nền) nằm ngoài vùng cuộn đó. Ép cuộn dọc cả
menu, theo đúng mẫu fullscreen đã có trong player.css:2716
(max-height:min(72dvh,480px) + overflow:auto) — chọn 480px thay vì 420px
(Nhóm B) vì đó là con số đã có sẵn trong code thật cho cùng panel.
(Mở lên trên nhờ class dropup thêm bằng JS — xem startPlayerMenuFixes.)
Riêng mobile (≤640px): player chỉ cao ~56.25vw (390px → 219px), khoảng
trống phía trên control bar ≈ chiều cao player − 58px thanh bar; menu phụ
đề cao ~320px KHÔNG thể nằm gọn trong đó nên phần trên (tiêu đề/tabs/2
cột ngôn ngữ) bị #rp-player overflow:hidden cắt mất — đo thật: menu
top −29px trong khi player top 128px, elementFromPoint tại điểm trong
menu nhưng ngoài player trả về container trang (không phải menu). Ép
max-height theo đúng chiều cao player (56.25vw − 70px ≈ 149px ở 390px)
để menu nằm gọn trong player và cuộn nội bộ tới mọi hàng. */
#rp-player .b_func .dropdown-menu.player-dm{
  max-height:min(72vh,480px) !important;
  overflow-y:auto !important;
  overflow-x:hidden !important;
  overscroll-behavior:contain;
  scrollbar-width:thin;
}
@media screen and (max-width: 640px) {
  #rp-player .b_func .dropdown-menu.player-dm{
    max-height:calc(56.25vw - 70px) !important;
  }
}
/* Fix 3 (24/11/2026) — #player_top kẹt opacity 1 (animation bc-chrome-rise
… both giữ lại), z-index 100, pointer-events auto, dải 50px trên cùng mobile
chặn chạm; nội dung rỗng trên mobile (tiêu đề display:none). Rule 1 sửa lỗi
chạm mọi viewport; rule 2 chỉ xóa vệt đen rỗng trên mobile. */
#player_top{pointer-events:none !important}
@media screen and (max-width:640px){#player_top{display:none !important}}
`;

const loadScript = (src, id) => new Promise((resolve, reject) => {
    if (document.getElementById(id)) return resolve();
    const s = document.createElement('script');
    s.id = id; s.src = src; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Không tải được ${src}`));
    document.body.appendChild(s);
});

const loadCss = (href, id, { nonBlocking = false } = {}) => {
    if (document.getElementById(id)) return;
    const l = document.createElement('link');
    l.id = id; l.rel = 'stylesheet'; l.href = href;
    if (nonBlocking) { l.media = 'print'; l.onload = () => { l.media = 'all'; }; }
    document.head.appendChild(l);
};

const injectStyle = (id, css) => {
    if (document.getElementById(id)) return;
    const st = document.createElement('style');
    st.id = id; st.textContent = css;
    document.head.appendChild(st);
};

const removeNode = (id) => { const el = document.getElementById(id); if (el) el.remove(); };

// Hash tập phim từ link_embed (vd https://v8.streamvsmov.com/video/<hash>).
// Chỉ dùng cho #rp-player data-hash (origin.js đọc 1 lần); URL phát thật lấy
// từ signedMasterUrl nên hash sai/thiếu cũng không chặn phát.
const extractVideoHash = (linkEmbed) => {
    try {
        const u = new URL(linkEmbed);
        return u.pathname.split('/').filter(Boolean).pop() || '';
    } catch { return ''; }
};

// playerOptions đúng shape template-embed.html (origin.js đọc ở dòng 2461+).
const buildPlayerOptions = ({ m3u8, subtitles, segmentCdnHosts }) => ({
    logo: '',
    subtitles: (subtitles || []).map((s) => ({
        name: s.label || s.code || 'Phụ đề',
        type: 'local',
        url: s.file, // URL tuyệt đối (backend đã resolve) — origin.js cộng origin vào URL tương đối (N2) nên bắt buộc tuyệt đối
        _inSubtitleFolder: true,
        code: s.code || 'vie',
    })),
    audios: [],
    thumb: '',
    linkVast: '',
    skipOffset: '5',
    enableSignedUrl: true, // N1 bắt buộc — origin.js tự dựng ${origin}/stream/{hash}/master.m3u8 nếu tắt
    signedMasterUrl: m3u8,
    volume: 100,
    mute: false,
    segmentCdnHosts: Array.isArray(segmentCdnHosts) ? segmentCdnHosts : [],
});

// Gắn preconnect + preload cho master.m3u8 và 2 segment đầu ngay khi extract xong,
// khớp cơ chế head preload của vsmov gốc để trình duyệt kéo sẵn chunk đầu vào cache.
const applyStreamPreloadHints = ({ m3u8, segmentCdnHosts, preloadSegments }) => {
    try {
        document.querySelectorAll('link[data-wp-preload="1"]').forEach((el) => el.remove());
        const hosts = new Set(Array.isArray(segmentCdnHosts) ? segmentCdnHosts : []);
        if (m3u8) {
            try { hosts.add(new URL(m3u8).origin); } catch { /* bỏ qua */ }
        }
        (Array.isArray(preloadSegments) ? preloadSegments : []).forEach((segUrl) => {
            try { hosts.add(new URL(segUrl).origin); } catch { /* bỏ qua */ }
        });
        hosts.forEach((origin) => {
            if (!origin) return;
            const dnsLink = document.createElement('link');
            dnsLink.rel = 'dns-prefetch';
            dnsLink.href = origin.replace(/^https?:/, '');
            dnsLink.setAttribute('data-wp-preload', '1');
            document.head.appendChild(dnsLink);

            const pre = document.createElement('link');
            pre.rel = 'preconnect';
            pre.href = origin;
            pre.crossOrigin = 'anonymous';
            pre.setAttribute('data-wp-preload', '1');
            document.head.appendChild(pre);
        });

        const useRelayPreload = typeof window !== 'undefined' && window.location.protocol === 'https:';
        const preloadEntries = [];
        if (m3u8) preloadEntries.push({ href: m3u8, crossOrigin: 'anonymous' });
        (Array.isArray(preloadSegments) ? preloadSegments : []).slice(0, 2).forEach((u) => {
            if (!u) return;
            if (useRelayPreload && /^https:\/\/[^/]*\.(?:streamvsmov|vsmov)\.com\//i.test(u) && !/\.(?:m3u8|vtt)(?:\?|$)/i.test(u)) {
                const relayHref = `/cdn-stream?url=${encodeURIComponent(u)}`;
                if (!preloadEntries.some((item) => item.href === relayHref)) {
                    preloadEntries.push({ href: relayHref, crossOrigin: '' });
                }
            } else if (!preloadEntries.some((item) => item.href === u)) {
                preloadEntries.push({ href: u, crossOrigin: 'anonymous' });
            }
        });
        preloadEntries.forEach(({ href, crossOrigin }) => {
            const link = document.createElement('link');
            link.rel = 'preload';
            link.as = 'fetch';
            link.href = href;
            if (crossOrigin) link.crossOrigin = crossOrigin;
            link.setAttribute('data-wp-preload', '1');
            document.head.appendChild(link);
        });
    } catch { /* bỏ qua */ }
};

// Nút brand PhimVietHay — y hệt mountVsmovBrand trong template-embed.html,
// chỉ đổi logoUrl (logo mình), href ('/'), title/alt ('PhimVietHay'). GIỮ
// nguyên tên class .vsmov-player-brand (N5: broadcast-player.css style theo
// class này — đổi tên là mất style nút).
const mountPlayerBrand = () => {
    const subBtn = document.querySelector('.b_func .item-sub') || document.querySelector('.jw-caption-button');
    if (!subBtn || !subBtn.parentElement) return false;
    if (document.querySelector('.vsmov-player-brand')) return true;
    const a = document.createElement('a');
    a.className = 'vsmov-player-brand item-btn';
    a.href = '/';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = 'PhimVietHay';
    a.setAttribute('aria-label', 'PhimVietHay');
    a.innerHTML =
        '<span class="line-center vsmov-player-brand-inner">' +
        '<img src="' + logoImg + '" alt="PhimVietHay" decoding="async" loading="lazy" />' +
        '</span>';
    subBtn.parentElement.insertBefore(a, subBtn);
    return true;
};

// Màn hình loading % + click-to-play của template (origin.js gọi
// window.bcSetPlayerLoad / window.bcHidePlayerLoad, có guard typeof nên
// thiếu cũng không vỡ, nhưng giữ lại để có UX loading như bản gốc).
const startBootController = () => {
    const boot = document.getElementById('bc-player-boot');
    const numEl = document.getElementById('bc-load-num');
    const shell = document.getElementById('rp-player');
    if (!boot || !numEl) return () => { };
    const arcEl = boot.querySelector('.bc-load-arc');
    if (shell) shell.classList.add('bc-booting');
    let display = 0;
    let target = 4;
    let done = false;
    let raf = 0;
    const paint = (p) => {
        const v = Math.max(0, Math.min(100, Math.round(p)));
        numEl.textContent = String(v);
        if (arcEl) arcEl.style.strokeDashoffset = String(100 - v);
        boot.setAttribute('aria-label', 'Loading ' + v + '%');
    };
    const tick = () => {
        raf = 0;
        const diff = target - display;
        if (Math.abs(diff) < 0.15) { display = target; paint(display); return; }
        display += diff * 0.14;
        paint(display);
        raf = requestAnimationFrame(tick);
    };
    const setProgress = (p, force) => {
        if (done && !force) return;
        target = Math.max(target, Math.min(100, Number(p) || 0));
        if (!raf) raf = requestAnimationFrame(tick);
    };
    const onBcLoad = (e) => {
        const p = e && e.detail && e.detail.percent;
        if (typeof p === 'number') setProgress(p);
    };
    window.bcSetPlayerLoad = setProgress;
    window.addEventListener('bc-player-load', onBcLoad);
    setProgress(8);
    const soft = setInterval(() => {
        if (done || target >= 38) { clearInterval(soft); return; }
        setProgress(Math.min(38, target + 2.5));
    }, 280);
    const hideBoot = () => {
        if (done) return;
        done = true;
        clearInterval(soft);
        setProgress(100, true);
        paint(100);
        boot.classList.add('is-done');
        if (shell) shell.classList.remove('bc-booting');
        setTimeout(() => { if (boot.parentNode) boot.parentNode.removeChild(boot); }, 320);
    };
    window.bcHidePlayerLoad = hideBoot;
    boot.style.pointerEvents = 'auto';
    boot.style.cursor = 'pointer';
    const onBootClick = () => {
        hideBoot();
        try {
            const p = window.jwplayer && window.jwplayer('player');
            if (p && typeof p.play === 'function') p.play(true);
        } catch (e) { }
    };
    boot.addEventListener('click', onBootClick);
    let bootTries = 0;
    let sawJw = false;
    const bootTimer = setInterval(() => {
        const jw = document.querySelector('.jwplayer');
        if (jw) sawJw = true;
        const playing = jw && jw.classList.contains('jw-state-playing');
        const waiting = jw && (jw.classList.contains('jw-state-idle') || jw.classList.contains('jw-state-paused'));
        if (playing || (sawJw && waiting && target >= 50 && bootTries > 6)) {
            clearInterval(bootTimer);
            hideBoot();
            return;
        }
        if (jw && jw.classList.contains('jw-state-buffering') && target < 85) {
            setProgress(Math.min(85, target + 3));
        }
        if (++bootTries > 50) { clearInterval(bootTimer); hideBoot(); }
    }, 120);
    return () => {
        clearInterval(soft);
        clearInterval(bootTimer);
        boot.removeEventListener('click', onBootClick);
        window.removeEventListener('bc-player-load', onBcLoad);
        delete window.bcSetPlayerLoad;
        delete window.bcHidePlayerLoad;
    };
};
import { getMovieDetail, getMoviesBySlug, IMG_URL, slugifyText } from '../services/movieService';
import { setWatchHistory, checkFavoriteStatus, toggleFavorite } from '../services/authService';
import { getMovieRatingStats } from '../services/reviewService';
import { saveWatchProgress, getSavedProgress } from '../components/movies/ContinueWatchingRow';
import SaveToPlaylistModal from '../components/movies/SaveToPlaylistModal';
import WatchCompanion from '../components/companion/WatchCompanion';
import logoImg from '../assets/logo.png';

// --- mapSubtitleTracks (inline từ playerLogic.js — bản viết lại đã xóa) ---
// Map shape backend {file,label,code} -> JW track, vie mặc định.
// Copy y nguyên logic từ playerLogic.js (44f0df6) để WatchMovie không còn
// phụ thuộc file đó; chỉ đổi `export` -> local.
const LANGUAGE_NAMES = {
    vie: { name: "Tiếng Việt", priority: 1 },
    eng: { name: "English", priority: 2 },
    jpn: { name: "Tiếng Nhật", priority: 3 },
    kor: { name: "Tiếng Hàn", priority: 4 },
    chi: { name: "Tiếng Trung", priority: 5 },
    zho: { name: "Tiếng Trung", priority: 5 },
    tha: { name: "Tiếng Thái", priority: 6 },
    ind: { name: "Tiếng Indonesia", priority: 7 },
    fre: { name: "Tiếng Pháp", priority: 8 },
    fra: { name: "Tiếng Pháp", priority: 8 },
    ger: { name: "Tiếng Đức", priority: 9 },
    deu: { name: "Tiếng Đức", priority: 9 },
    spa: { name: "Tiếng Tây Ban Nha", priority: 10 },
    rus: { name: "Tiếng Nga", priority: 11 },
};

const SRCLANG_MAP = {
    vie: "vi",
    eng: "en",
    chi: "zh",
    zho: "zh",
    kor: "ko",
    jpn: "ja",
    tha: "th",
    ind: "id",
    fre: "fr",
    fra: "fr",
    ger: "de",
    deu: "de",
    spa: "es",
    rus: "ru",
};

function iso6392ToSrclang(code) {
    if (!code || typeof code !== "string") return "vi";
    const c = code.trim().toLowerCase();
    if (SRCLANG_MAP[c]) return SRCLANG_MAP[c];
    return c.length >= 2 ? c.slice(0, 2) : "vi";
}

function mapLanguageCode(code) {
    if (!code || typeof code !== "string") return { name: "—", priority: 99 };
    const entry = LANGUAGE_NAMES[code.trim().toLowerCase()];
    if (entry) return { ...entry };
    return { name: code.trim().toUpperCase(), priority: 99 };
}

function sortPlayerSubtitles(tracks) {
    const seen = new Set();
    const list = (Array.isArray(tracks) ? tracks : []).filter((t) => {
        if (!t || typeof t.file !== "string" || !t.file.trim()) return false;
        const key = String(t.code || t.file).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    return list
        .map((t, index) => ({ t, index }))
        .sort((a, b) => {
            const pa = mapLanguageCode(a.t.code).priority;
            const pb = mapLanguageCode(b.t.code).priority;
            return pa - pb || a.index - b.index;
        })
        .map(({ t }) => t);
}

function findDefaultSubtitleIndex(tracks) {
    const list = Array.isArray(tracks) ? tracks : [];
    const vieIdx = list.findIndex(
        (t) => typeof t.code === "string" && t.code.toLowerCase().startsWith("vie"),
    );
    return vieIdx >= 0 ? vieIdx : 0;
}

function mapSubtitleTracks(subtitles) {
    const sorted = sortPlayerSubtitles(subtitles);
    const defaultIdx = findDefaultSubtitleIndex(sorted);
    return sorted.map((s, i) => ({
        file: s.file,
        kind: "subtitles",
        label:
            typeof s.label === "string" && s.label.trim()
                ? s.label.trim()
                : mapLanguageCode(s.code).name,
        srclang: iso6392ToSrclang(s.code || "vie"),
        default: i === defaultIdx,
    }));
}

const Toast = ({ message, onClose }) => {
    useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
    return (
        <div className="fixed top-20 right-4 z-[200] bg-black/90 border-l-4 border-red-600 text-white px-4 py-3 rounded shadow-2xl flex items-center gap-3 animate-fade-in-down max-w-[90vw]">
            <div className="bg-red-600 p-1 rounded-full"><FaHeart className="text-white text-[10px]" /></div>
            <span className="text-sm font-medium line-clamp-1">{message}</span>
        </div>
    );
};

const WatchMovie = () => {
    const { slug } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const currentEpSlug = searchParams.get('tap');
    const playerRef = useRef(null);

    // --- Trình phát riêng (JWPlayer + origin.js copy) ---
    const [playerError, setPlayerError] = useState(null);
    const [retryTick, setRetryTick] = useState(0);
    const mountedRef = useRef(true);
    const scriptsPromiseRef = useRef(null);
    const originExecutedRef = useRef(false);
    const jwReadyRef = useRef(false);
    const runIdRef = useRef(0);
    const keyRef = useRef(null);
    const brandTimerRef = useRef(null);
    const bootCleanupRef = useRef(null);

    // Nạp song song jQuery + JWPlayer 8.38.3 + key + Bootstrap + text origin.js
    // (1 lần / lần mount; lỗi thì xóa cache để nút "Thử lại" tải lại từ đầu).
    const fetchPlayerKey = async () => {
        if (keyRef.current) return keyRef.current;
        try {
            const cached = sessionStorage.getItem('phimviethay_jw_key');
            if (cached) {
                keyRef.current = cached;
                fetch(`${API_BASE}/player-key`)
                    .then((r) => (r.ok ? r.json() : null))
                    .then((d) => {
                        if (d?.key) {
                            keyRef.current = d.key;
                            sessionStorage.setItem('phimviethay_jw_key', d.key);
                        }
                    })
                    .catch(() => { });
                return cached;
            }
        } catch { /* bỏ qua */ }
        const res = await fetch(`${API_BASE}/player-key`);
        if (!res.ok) throw new Error(`Không lấy được key trình phát (HTTP ${res.status}).`);
        const data = await res.json();
        if (!data?.key) throw new Error('Không lấy được key trình phát.');
        keyRef.current = data.key;
        try { sessionStorage.setItem('phimviethay_jw_key', data.key); } catch { /* bỏ qua */ }
        return data.key;
    };

    const ensurePlayerScripts = () => {
        if (!scriptsPromiseRef.current) {
            scriptsPromiseRef.current = (async () => {
                const [, , key, , originText] = await Promise.all([
                    window.jQuery ? Promise.resolve() : loadScript(JQUERY_JS, 'phimviethay-jquery'),
                    window.jwplayer ? Promise.resolve() : loadScript(JWPLAYER_JS, 'phimviethay-jwplayer'),
                    fetchPlayerKey(),
                    loadScript(BOOTSTRAP_JS, 'phimviethay-bootstrap').catch(() => {
                        if (!window.bootstrap) {
                            window.bootstrap = { Tooltip: function () { }, Dropdown: function () { } };
                        }
                    }),
                    fetch(ORIGIN_JS).then(async (r) => {
                        if (!r.ok) throw new Error(`Không tải được origin.js (HTTP ${r.status}).`);
                        const text = await r.text();
                        if (!text || text.length < 10000) throw new Error('Không tải được origin.js.');
                        return text;
                    }),
                ]);
                window.jwplayer.key = key;
                return originText;
            })();
            scriptsPromiseRef.current.catch(() => { scriptsPromiseRef.current = null; });
        }
        return scriptsPromiseRef.current;
    };

    const startBrandPoller = () => {
        if (brandTimerRef.current) return;
        let tries = 0;
        brandTimerRef.current = setInterval(() => {
            if (mountPlayerBrand() || ++tries > 200) {
                clearInterval(brandTimerRef.current);
                brandTimerRef.current = null;
            }
        }, 200);
    };

    // Fix 2+4 (24/11/2026, Nhóm B): menu phụ đề/cài đặt là Bootstrap
    // dropdown (<ul class="dropdown-menu player-dm">) mở XUỐNG dưới rồi bị
    // #rp-player{overflow:hidden} cắt. Ép dropup (mở lên trên) bằng cách thêm
    // class `dropup` vào cha .p_b-right sau khi origin.js render .b_func.
    // KHÔNG dùng CSS-only top:auto/bottom:100% (giết transform của Popper,
    // mất căn ngang). Kèm reset slide "Tuỳ chỉnh" về chính khi menu Cài đặt
    // đóng, để lần mở sau không kẹt ở slide con.
    const dropupTimerRef = useRef(null);
    const menuFixCleanupRef = useRef(null);
    const startPlayerMenuFixes = () => {
        if (!dropupTimerRef.current) {
            let tries = 0;
            dropupTimerRef.current = setInterval(() => {
                const el = document.querySelector('#rp-player .p_b-right');
                if (el) {
                    el.classList.add('dropup');
                    clearInterval(dropupTimerRef.current);
                    dropupTimerRef.current = null;
                } else if (++tries > 200) {
                    clearInterval(dropupTimerRef.current);
                    dropupTimerRef.current = null;
                }
            }, 200);
        }
        if (menuFixCleanupRef.current) return;
        const onDropdownHidden = (e) => {
            const menu = e.target?.closest?.('.b_func')?.querySelector('.item-setup + .dropdown-menu');
            if (!menu) return;
            menu.querySelectorAll('.sub-slide').forEach((el) => { el.style.display = 'none'; });
            const main = menu.querySelector('.content-slide');
            if (main) main.style.display = '';
        };
        document.addEventListener('hidden.bs.dropdown', onDropdownHidden);
        menuFixCleanupRef.current = () => document.removeEventListener('hidden.bs.dropdown', onDropdownHidden);
    };

    const [movie, setMovie] = useState(null);
    const [episodes, setEpisodes] = useState([]);
    const [currentEpisode, setCurrentEpisode] = useState(null);
    const [currentServer, setCurrentServer] = useState(0);

    const [casts, setCasts] = useState([]);
    const [relatedMovies, setRelatedMovies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isLightOff, setIsLightOff] = useState(false);
    const [isTheater, setIsTheater] = useState(false);
    const [toastMsg, setToastMsg] = useState('');
    const [isFavorite, setIsFavorite] = useState(false);
    const [showPlaylistModal, setShowPlaylistModal] = useState(false);
    const [watchedEpisodes, setWatchedEpisodes] = useState([]);
    const [activeSubtitleUrl, setActiveSubtitleUrl] = useState('');
    const playerShellRef = useRef(null);

    // --- Xem Tiếp (Resume Modal) & Tự Động Chuyển Tập (Auto Next) ---
    // Thời gian cửa sổ cuối tập mặc định (90 giây cuối phim theo chuẩn)
    const AUTO_NEXT_WINDOW_SEC = 90;
    const [showResume, setShowResume] = useState(false);
    const [resumeTime, setResumeTime] = useState(0);
    const resumeHandledRef = useRef(false);

    const [showAutoNext, setShowAutoNext] = useState(false);
    const [autoNextCountdown, setAutoNextCountdown] = useState(0);
    const [autoNextWindow, setAutoNextWindow] = useState(AUTO_NEXT_WINDOW_SEC);
    const [autoNextPauseState, setAutoNextPauseState] = useState(null); // null | 'paused' | 'buffering'
    const isAutoNextDismissed = useRef(false);
    const autoNextAdvancingRef = useRef(false);
    const playerTrackingCleanupRef = useRef(null);
    const watchCtxRef = useRef({ movieSlug: null, epSlug: null, nextEp: null, handleChangeEpisode: null });

    const formatSeconds = (sec) => {
        if (!sec || isNaN(sec)) return '00:00';
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = Math.floor(sec % 60);
        if (h > 0) {
            return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const getNextEpisode = () => {
        if (!episodes || episodes.length === 0 || !currentEpisode) return null;
        const safeServerIndex = episodes[currentServer] ? currentServer : 0;
        const serverData = episodes[safeServerIndex]?.server_data || [];
        if (serverData.length === 0) return null;
        const currentIndex = serverData.findIndex(e => e.slug === currentEpisode.slug);
        if (currentIndex !== -1 && currentIndex < serverData.length - 1) return serverData[currentIndex + 1];
        return null;
    };

    // Reset trạng thái khi đổi tập
    useEffect(() => {
        if (playerTrackingCleanupRef.current) {
            playerTrackingCleanupRef.current();
            playerTrackingCleanupRef.current = null;
        }
        setShowAutoNext(false);
        setAutoNextCountdown(0);
        setAutoNextWindow(AUTO_NEXT_WINDOW_SEC);
        setAutoNextPauseState(null);
        isAutoNextDismissed.current = false;
        autoNextAdvancingRef.current = false;
        resumeHandledRef.current = false;
    }, [currentEpisode?.slug]);

    const handleResume = () => {
        setShowResume(false);
        const p = window.jwplayer && window.jwplayer('player');
        if (p && typeof p.seek === 'function') {
            try {
                p.seek(resumeTime);
                p.play();
            } catch (err) {}
        }
    };

    const handleRestart = () => {
        setShowResume(false);
        const p = window.jwplayer && window.jwplayer('player');
        if (p && typeof p.seek === 'function') {
            try {
                p.seek(0);
                p.play();
                if (movie?.slug && currentEpisode?.slug) {
                    saveWatchProgress(movie.slug, currentEpisode.slug, 0, p.getDuration ? p.getDuration() : 0);
                }
            } catch (err) {}
        }
    };

    const handleNextEpisodeNow = (e) => {
        if (e) e.stopPropagation();
        if (autoNextAdvancingRef.current) return;
        const nEp = getNextEpisode();
        if (!nEp) return;
        autoNextAdvancingRef.current = true;
        setShowAutoNext(false);
        setAutoNextPauseState(null);
        handleChangeEpisode(nEp);
    };

    const handleDismissAutoNext = (e) => {
        if (e) e.stopPropagation();
        setShowAutoNext(false);
        setAutoNextPauseState(null);
        isAutoNextDismissed.current = true;
    };

    // --- Chon tap: sap xep / tim tap / render theo dot ---
    const [epSort, setEpSort] = useState(() => {
        try { return localStorage.getItem('ep_sort_order') === 'desc' ? 'desc' : 'asc'; } catch (e) { return 'asc'; }
    });
    // Render theo cua so: chi hien ~100 tap/lan, cua so mac dinh chua tap dang xem
    // (vd tap 1156 trong danh sach 1->N nam o khoang 1101-1180) thay vi mo rong
    // tu dau toi tap do (se render het 1180 nut).
    const [epWinStart, setEpWinStart] = useState(0);
    const [epWinCount, setEpWinCount] = useState(EP_PAGE);
    const [epQuery, setEpQuery] = useState('');
    const [epSearchMsg, setEpSearchMsg] = useState('');
    const epListRef = useRef(null);
    const epBtnRefs = useRef({});
    const [jumpSlug, setJumpSlug] = useState(null);
    const [forumRating, setForumRating] = useState({ reviewCount: 0, avgRating: null });
    const [infoExpanded, setInfoExpanded] = useState(false);
    const [isDesktop, setIsDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true));

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mq = window.matchMedia('(min-width: 1024px)');
        const onChange = (e) => setIsDesktop(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);
    // --- Lazy: binh luan + phim tuong tu ---
    const [commentSectionRef, commentsVisible] = useOnScreen(LAZY_OPTS);
    const [relatedSectionRef, relatedVisible] = useOnScreen(LAZY_OPTS);
    const [relatedLoaded, setRelatedLoaded] = useState(false);

    useEffect(() => { try { localStorage.setItem('ep_sort_order', epSort); } catch (e) { } }, [epSort]);
    // Doi server / doi phim -> cua so ve dau danh sach
    useEffect(() => { setEpWinStart(0); setEpWinCount(EP_PAGE); setEpSearchMsg(''); }, [currentServer, slug]);

    const showToast = (msg) => setToastMsg(msg);
    const getActorImg = (path) => path ? `https://image.tmdb.org/t/p/w200${path}` : null;

    // Vong 2 (23/11/2026): tach fetch chinh khoi fetch phu.
    // Truoc day trinh phat phai doi: detail -> checkFavoriteStatus ->
    // getMoviesBySlug (phim tuong tu, ~0,9s) moi setLoading(false) nen
    // iframe xuat hien muon ~2,7s. Gio: co detail la hien trinh phat ngay;
    // fav/casts chay nen; phim tuong tu chi fetch khi panel sap vao viewport.
    useEffect(() => {
        if (!currentEpSlug) window.scrollTo(0, 0);
        const fetchData = async () => {
            if (!movie) setLoading(true);
            try {
                const data = await getMovieDetail(slug);
                if (data?.status && data?.movie) {
                    setMovie(data.movie);
                    const epList = Array.isArray(data.episodes) ? data.episodes : [];
                    setEpisodes(epList);

                    // Luôn ưu tiên nguồn chính (Vsmov / is_nguonc === false) khi mở phim mới; chỉ dùng Nguồn C nếu nguồn chính không có tập
                    const primaryIdx = epList.findIndex((sv) =>
                        Array.isArray(sv?.server_data) &&
                        sv.server_data.length > 0 &&
                        !sv.server_data[0]?.is_nguonc
                    );
                    const fallbackIdx = epList.findIndex((sv) => Array.isArray(sv?.server_data) && sv.server_data.length > 0);
                    const defaultServerIndex = primaryIdx !== -1 ? primaryIdx : (fallbackIdx !== -1 ? fallbackIdx : 0);
                    setCurrentServer(defaultServerIndex);
                    try { localStorage.removeItem('preferred_server'); } catch { /* bỏ qua nếu storage bị chặn */ }

                    const serverData = epList[defaultServerIndex]?.server_data || [];
                    if (serverData.length > 0) {
                        let foundEp = serverData.find(e => e.slug === currentEpSlug);
                        if (!foundEp) foundEp = serverData[0];
                        setCurrentEpisode(foundEp);
                    }
                    setLoading(false); // hien trinh phat + tap hien tai ngay

                    const key = `watched_${data.movie._id}`;
                    const saved = JSON.parse(localStorage.getItem(key)) || [];
                    setWatchedEpisodes(saved);

                    // Phu: chay nen, khong chan trinh phat
                    if (Array.isArray(data.movie.actor)) {
                        setCasts(
                            data.movie.actor
                                .filter((a) => a && !String(a).toLowerCase().includes('đang cập nhật'))
                                .map((name) => (typeof name === 'string' ? { name } : name))
                        );
                    }
                    getMovieRatingStats(data.movie.slug).then(setForumRating).catch(() => {});
                    checkFavoriteStatus(data.movie.slug).then(setIsFavorite).catch(() => { });
                }
            } catch (error) { console.error(error); } finally { setLoading(false); }
        };
        fetchData();
    }, [slug]);

    // Phim tuong tu: chi fetch khi panel sap vao viewport (panel da doi
    // len ngay duoi phan chon tap nen thuong thay ngay sau khi mo trang,
    // nhung van khong chan trinh phat).
    useEffect(() => {
        if (!relatedVisible || !movie || relatedLoaded) return;
        if (!movie.category?.[0]) return;
        setRelatedLoaded(true);
        const catSlug = movie.category[0].slug;
        const randomPage = Math.floor(Math.random() * 5) + 1;
        getMoviesBySlug(catSlug, randomPage, 'the-loai').then(relatedData => {
            if (relatedData?.data?.items) {
                setRelatedMovies(relatedData.data.items.filter(m => m.slug !== movie.slug).sort(() => Math.random() - 0.5));
            }
        }).catch(() => { });
    }, [relatedVisible, movie, relatedLoaded]);

    useEffect(() => {
        if (episodes.length > 0) {
            const safeServerIndex = episodes[currentServer] ? currentServer : 0;
            const serverData = episodes[safeServerIndex]?.server_data || [];
            if (currentEpSlug) {
                const found = serverData.find(e => e.slug === currentEpSlug);
                if (found) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    setCurrentEpisode(found);
                    if (movie) {
                        setWatchHistory({ movieSlug: movie.slug, episodeSlug: found.slug, movieName: movie.name, movieThumb: movie.thumb_url, episodeName: found.name });
                        const key = `watched_${movie._id}`;
                        const currentList = JSON.parse(localStorage.getItem(key)) || [];
                        if (!currentList.includes(found.slug)) {
                            const newList = [...currentList, found.slug];
                            localStorage.setItem(key, JSON.stringify(newList));
                            setWatchedEpisodes(newList);
                        }
                    }
                }
            }
        }
    }, [currentEpSlug, episodes, currentServer, movie]);

    // Logic đổi server giữ nguyên tập
    useEffect(() => {
        if (movie && episodes.length > 0 && currentEpisode) {
            const currentEpName = currentEpisode.name;
            const newServerData = episodes[currentServer]?.server_data;
            if (!newServerData || newServerData.length === 0) return;

            let foundEp = newServerData.find(e => e.name === currentEpName);
            if (!foundEp) {
                // Fallback tìm theo slug nếu name khác
                let oldIndex = -1;
                for (const sv of episodes) {
                    const idx = sv.server_data.findIndex(e => e.slug === currentEpisode.slug);
                    if (idx !== -1) { oldIndex = idx; break; }
                }
                foundEp = (oldIndex !== -1 && newServerData[oldIndex]) ? newServerData[oldIndex] : newServerData[0];
            }
            if (foundEp && foundEp.slug !== currentEpisode.slug) {
                setCurrentEpisode(foundEp);
                setSearchParams({ tap: foundEp.slug });
            }
        }
    }, [currentServer, episodes, movie, currentEpisode, setSearchParams]);

    // Nạp asset trình phát 1 lần khi mở trang xem (gỡ khi rời trang).
    // CSS player + guard + font/FA; script (jQuery/JWPlayer/Bootstrap) nạp
    // lười trong ensurePlayerScripts khi đã có tập (cần DOM #rp-player).
    useEffect(() => {
        mountedRef.current = true;
        loadCss(PLAYER_CSS, 'phimviethay-player-css');
        loadCss(BROADCAST_CSS, 'phimviethay-broadcast-css');
        loadCss(FA_CSS, 'phimviethay-fa-css', { nonBlocking: true });
        loadCss(PLAYER_FONTS_CSS, 'phimviethay-player-fonts', { nonBlocking: true });
        injectStyle('phimviethay-player-guard', PLAYER_GUARD_CSS);
        document.body.classList.add('bc-player-page');
        return () => {
            mountedRef.current = false;
            try {
                const p = window.jwplayer && window.jwplayer('player');
                if (p && typeof p.remove === 'function') p.remove();
            } catch (e) { }
            if (window.jQuery) window.jQuery(document).off('.bcOrigin');
            if (brandTimerRef.current) { clearInterval(brandTimerRef.current); brandTimerRef.current = null; }
            if (dropupTimerRef.current) { clearInterval(dropupTimerRef.current); dropupTimerRef.current = null; }
            if (menuFixCleanupRef.current) { menuFixCleanupRef.current(); menuFixCleanupRef.current = null; }
            if (bootCleanupRef.current) { bootCleanupRef.current(); bootCleanupRef.current = null; }
            if (playerTrackingCleanupRef.current) { playerTrackingCleanupRef.current(); playerTrackingCleanupRef.current = null; }
            removeNode('phimviethay-player-css');
            removeNode('phimviethay-broadcast-css');
            removeNode('phimviethay-fa-css');
            removeNode('phimviethay-player-fonts');
            removeNode('phimviethay-player-guard');
            document.querySelectorAll('link[data-wp-preload="1"]').forEach((el) => el.remove());
            document.body.classList.remove('bc-player-page');
            document.querySelectorAll('.tooltip').forEach((el) => el.remove());
            delete window.playerOptions;
            delete window.videoSrc;
            originExecutedRef.current = false;
            jwReadyRef.current = false;
        };
    }, []);

    // Lưu và hiển thị Xem tiếp / Auto-next trên trình duyệt
    const attachProgressTracking = (p, movieSlug, epSlug) => {
        if (!p || typeof p.on !== 'function' || !movieSlug) return;
        
        // Kiểm tra xem tập này có lưu mốc thời gian xem dở (> 15s và chưa hết tập) không để hiện popup hỏi
        if (!resumeHandledRef.current) {
            const saved = getSavedProgress(movieSlug, epSlug);
            const isFinished = saved?.duration > 0 && (saved.duration - saved.currentTime) <= 60;
            if (saved && saved.episodeSlug === epSlug && saved.currentTime > 15 && !isFinished) {
                resumeHandledRef.current = true;
                setResumeTime(saved.currentTime);
                setShowResume(true);
                // Tạm dừng video để người xem chủ động chọn
                p.once('play', () => {
                    setTimeout(() => {
                        try { p.pause(); } catch (e) {}
                    }, 150);
                });
            } else {
                resumeHandledRef.current = true;
                setShowResume(false);
            }
        }

        // Gỡ listener cũ trước khi gắn mới để tránh nhân đôi handler khi đổi tập qua p.load()
        if (playerTrackingCleanupRef.current) {
            playerTrackingCleanupRef.current();
            playerTrackingCleanupRef.current = null;
        }

        const resolvePauseReason = (rawState) => {
            if (rawState === 'paused') return 'paused';
            if (rawState === 'buffering' || rawState === 'idle') return 'buffering';
            return null;
        };

        const syncAutoNextFromPlayback = (pos, dur, stateOverride) => {
            if (!mountedRef.current || autoNextAdvancingRef.current) return;
            const ctx = watchCtxRef.current;
            const targetNextEp = ctx.nextEp || getNextEpisode();
            if (!targetNextEp || isAutoNextDismissed.current) {
                setShowAutoNext((prev) => (prev ? false : prev));
                setAutoNextPauseState((prev) => (prev ? null : prev));
                return;
            }
            if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(pos) || pos < 0) return;

            const windowSec = dur > 105
                ? AUTO_NEXT_WINDOW_SEC
                : (dur > 15 ? Math.min(15, Math.max(5, Math.floor(dur * 0.25))) : 0);

            const rawRemaining = Math.max(0, dur - pos);
            const remainingSec = Math.max(0, Math.ceil(rawRemaining));

            if (windowSec > 0 && rawRemaining <= windowSec) {
                const rawState = stateOverride || (typeof p.getState === 'function' ? p.getState() : 'playing');
                const pauseReason = resolvePauseReason(rawState);

                setAutoNextWindow((prev) => (prev !== windowSec ? windowSec : prev));
                setAutoNextCountdown(remainingSec);
                setAutoNextPauseState(pauseReason);
                setShowAutoNext(true);

                // Chỉ tự động chuyển tập khi video ĐANG PHÁT thực sự và chạy tới cuối (không chạy ngầm khi pause/mạng yếu)
                if (!pauseReason && rawRemaining <= 0.5) {
                    autoNextAdvancingRef.current = true;
                    setShowAutoNext(false);
                    setAutoNextPauseState(null);
                    (ctx.handleChangeEpisode || handleChangeEpisode)(targetNextEp);
                }
            } else {
                setShowAutoNext((prev) => (prev ? false : prev));
                setAutoNextPauseState((prev) => (prev ? null : prev));
            }
        };

        let lastSave = 0;
        const onTime = (e) => {
            const now = Date.now();
            const pos = e?.position ?? 0;
            const dur = e?.duration ?? 0;
            const ctx = watchCtxRef.current;
            const activeMovieSlug = ctx.movieSlug || movieSlug;
            const activeEpSlug = ctx.epSlug || epSlug;

            // 1. Lưu tiến trình mỗi 5s
            if (now - lastSave > 5000 && pos > 5 && activeMovieSlug && activeEpSlug) {
                lastSave = now;
                saveWatchProgress(activeMovieSlug, activeEpSlug, pos, dur);
            }

            // 2. Đồng bộ đếm ngược Auto-Next theo đúng thời gian phát còn lại của tập
            const currentState = typeof p.getState === 'function' ? p.getState() : 'playing';
            syncAutoNextFromPlayback(pos, dur, currentState);
        };

        const onPause = () => {
            try {
                const pos = p.getPosition ? p.getPosition() : 0;
                const dur = p.getDuration ? p.getDuration() : 0;
                const ctx = watchCtxRef.current;
                const activeMovieSlug = ctx.movieSlug || movieSlug;
                const activeEpSlug = ctx.epSlug || epSlug;
                if (pos > 5 && activeMovieSlug && activeEpSlug) {
                    saveWatchProgress(activeMovieSlug, activeEpSlug, pos, dur);
                }
                syncAutoNextFromPlayback(pos, dur, 'paused');
            } catch { /* bỏ qua lỗi khi player đang unmount */ }
        };

        const onBuffer = () => {
            try {
                const pos = p.getPosition ? p.getPosition() : 0;
                const dur = p.getDuration ? p.getDuration() : 0;
                syncAutoNextFromPlayback(pos, dur, 'buffering');
            } catch { /* bỏ qua lỗi khi player đang unmount */ }
        };

        const onPlay = () => {
            try {
                const pos = p.getPosition ? p.getPosition() : 0;
                const dur = p.getDuration ? p.getDuration() : 0;
                syncAutoNextFromPlayback(pos, dur, 'playing');
            } catch { /* bỏ qua lỗi khi player đang unmount */ }
        };

        const onSeek = (e) => {
            try {
                const pos = e?.offset ?? (p.getPosition ? p.getPosition() : 0);
                const dur = p.getDuration ? p.getDuration() : 0;
                const currentState = typeof p.getState === 'function' ? p.getState() : 'playing';
                syncAutoNextFromPlayback(pos, dur, currentState);
            } catch { /* bỏ qua lỗi khi player đang unmount */ }
        };

        const onSeeked = () => {
            try {
                const pos = p.getPosition ? p.getPosition() : 0;
                const dur = p.getDuration ? p.getDuration() : 0;
                const currentState = typeof p.getState === 'function' ? p.getState() : 'playing';
                syncAutoNextFromPlayback(pos, dur, currentState);
            } catch { /* bỏ qua lỗi khi player đang unmount */ }
        };

        const onComplete = () => {
            if (!mountedRef.current || autoNextAdvancingRef.current || isAutoNextDismissed.current) return;
            const ctx = watchCtxRef.current;
            const targetNextEp = ctx.nextEp || getNextEpisode();
            if (targetNextEp) {
                autoNextAdvancingRef.current = true;
                setShowAutoNext(false);
                setAutoNextPauseState(null);
                (ctx.handleChangeEpisode || handleChangeEpisode)(targetNextEp);
            }
        };

        p.on('time', onTime);
        p.on('pause', onPause);
        p.on('buffer', onBuffer);
        p.on('play', onPlay);
        p.on('seek', onSeek);
        p.on('seeked', onSeeked);
        p.on('complete', onComplete);

        playerTrackingCleanupRef.current = () => {
            try {
                if (typeof p.off === 'function') {
                    p.off('time', onTime);
                    p.off('pause', onPause);
                    p.off('buffer', onBuffer);
                    p.off('play', onPlay);
                    p.off('seek', onSeek);
                    p.off('seeked', onSeeked);
                    p.off('complete', onComplete);
                }
            } catch { /* bỏ qua lỗi khi gỡ listener */ }
        };
    };

    // Mở tập / đổi tập: lấy m3u8 + sub rồi setup (tập đầu) hoặc load() (đổi tập).
    useEffect(() => {
        if (!currentEpisode?.link_embed) return undefined;
        // Nếu là tập từ Nguồn C -> không nạp JWPlayer và không extract m3u8 (dùng iframe sandbox an toàn riêng)
        if (currentEpisode.is_nguonc || currentEpisode.link_embed.includes('streamc') || currentEpisode.link_embed.includes('nguonc')) {
            setPlayerError(null);
            try {
                const p = window.jwplayer && window.jwplayer('player');
                if (p && typeof p.pause === 'function') p.pause();
            } catch (e) { }
            return undefined;
        }

        const runId = ++runIdRef.current;
        let cancelled = false;
        setPlayerError(null);
        (async () => {
            try {
                // Chạy song song: nạp script/key/origin.js CÙNG LÚC với API tách m3u8 + preload segment
                const extractPromise = fetch(
                    `${API_BASE}/extract-m3u8?embed=${encodeURIComponent(currentEpisode.link_embed)}`
                ).then(async (res) => {
                    if (!res.ok) throw new Error(`Không lấy được link phát (HTTP ${res.status}) — thử đổi server khác.`);
                    const json = await res.json();
                    if (!json?.m3u8) throw new Error('Không lấy được link phát cho tập này — thử đổi server khác.');
                    if (!cancelled && mountedRef.current && runId === runIdRef.current) {
                        applyStreamPreloadHints(json);
                    }
                    return json;
                });

                const [originText, data] = await Promise.all([
                    ensurePlayerScripts(),
                    extractPromise,
                ]);
                if (cancelled || !mountedRef.current || runId !== runIdRef.current) return;
                const subs = Array.isArray(data.subtitles) ? data.subtitles : [];
                const sortedSubs = sortPlayerSubtitles(subs);
                const defSubIdx = findDefaultSubtitleIndex(sortedSubs);
                setActiveSubtitleUrl(sortedSubs[defSubIdx]?.file || sortedSubs[0]?.file || '');
                window.playerOptions = buildPlayerOptions({
                    m3u8: data.m3u8,
                    subtitles: subs,
                    segmentCdnHosts: data.segmentCdnHosts,
                });
                window.videoSrc = data.m3u8; // origin.js không đọc (N3) — giữ cho đủ shape template
                const tracks = [{ file: '', kind: 'thumbnails' }, ...mapSubtitleTracks(subs)];
                const needsSetup = !originExecutedRef.current || !document.querySelector('.jwplayer');
                if (needsSetup) {
                    if (!document.getElementById('rp-player') || !document.getElementById('player')) return;
                    bootCleanupRef.current = startBootController();
                    startBrandPoller();
                    startPlayerMenuFixes();
                    // origin.js nạp bằng <script> sẽ vỡ khi remount (top-level
                    // `const playerInstance` khai báo 2 lần trong global scope
                    // = SyntaxError, script không chạy). Nạp bằng fetch +
                    // new Function: const/let thành function-scope, chạy lại
                    // sạch mỗi lần mount; bare `playerOptions` / `jwplayer` /
                    // `$` vẫn resolve qua window như script thường. (Không CSP
                    // nào chặn eval: index.html và server đều không đặt
                    // Content-Security-Policy.)
                    if (window.jQuery) window.jQuery(document).off('.bcOrigin');
                    const namespacedOriginText = originText.replace(/\$\(document\)\.on\(\s*'([^']+)'/g, (_, evts) => {
                        const ns = evts.split(/\s+/).map((ev) => (ev.includes('.') ? ev : `${ev}.bcOrigin`)).join(' ');
                        return `$(document).on('${ns}'`;
                    });
                    new Function(namespacedOriginText)();
                    originExecutedRef.current = true;
                    const p = window.jwplayer('player');
                    p.on('ready', () => { jwReadyRef.current = true; });
                    attachProgressTracking(p, movie?.slug, currentEpisode?.slug);
                    p.on('setupError', (e) => {
                        // Setup hỏng (vd key lỗi 100011): gỡ player hỏng + reset
                        // cờ để nút "Thử lại" chạy lại toàn bộ setup thay vì
                        // load() trên player đã hỏng (load() sẽ lỗi tiếp).
                        originExecutedRef.current = false;
                        try { p.remove(); } catch (err) { }
                        if (mountedRef.current) setPlayerError(`Không khởi tạo được trình phát${e?.code ? ` (${e.code})` : ''}: ${e?.message || 'lỗi không rõ'}.`);
                    });
                    // DEFECT-1 (chỉ thuộc TestPlayer, đề phòng tái diễn):
                    // #rp-player có chiều cao tường minh qua aspect-ratio
                    // inline; kiểm tra lại computed height sau setup, nếu
                    // bằng 0 thì ép chiều cao pixel theo chiều rộng khung.
                    requestAnimationFrame(() => {
                        const shell = document.getElementById('rp-player');
                        if (shell && shell.getBoundingClientRect().height <= 0) {
                            const wrap = shell.parentElement;
                            if (wrap) shell.style.height = `${Math.round(wrap.clientWidth * 9 / 16)}px`;
                        }
                    });
                } else {
                    // Đổi tập: jwplayer().load() — giữ preload: 'auto' tránh tụt maxBufferLength.
                    const p = window.jwplayer('player');
                    p.load({ file: data.m3u8, type: 'hls', autostart: true, preload: 'auto', tracks });
                    p.play();
                    attachProgressTracking(p, movie?.slug, currentEpisode?.slug);
                    if (!mountPlayerBrand()) startBrandPoller();
                    startPlayerMenuFixes();
                }
            } catch (e) {
                if (!cancelled && mountedRef.current && runId === runIdRef.current) {
                    setPlayerError(e?.message || 'Không phát được tập này.');
                }
            }
        })();
        return () => { cancelled = true; };
    }, [currentEpisode, retryTick]);

    const handleChangeEpisode = (ep) => {
        setShowResume(false);
        resumeHandledRef.current = false;
        setCurrentEpisode(ep);
        setSearchParams({ tap: ep.slug });
    };

    // Giữ tham chiếu mới nhất cho các listener của JWPlayer (tránh stale closure khi đổi tập/server)
    useEffect(() => {
        watchCtxRef.current = {
            movieSlug: movie?.slug,
            epSlug: currentEpisode?.slug,
            nextEp: getNextEpisode(),
            handleChangeEpisode,
        };
    });

    // --- Sap xep / tim tap ---
    // API vsmov tra danh sach tap khong theo thu tu (vd One Piece: khoi
    // 1156-1171 roi moi toi 1123-1155...), nen sap xep 1->N / N->1 la can.
    const displayEpisodes = episodes[currentServer] ? episodes[currentServer] : episodes[0];
    const sortedEpisodes = useMemo(() => {
        const list = [...(displayEpisodes?.server_data || [])];
        list.sort((a, b) => {
            const na = epNumber(a), nb = epNumber(b);
            if (na !== null && nb !== null) return epSort === 'asc' ? na - nb : nb - na;
            const cmp = String(a.name).localeCompare(String(b.name));
            return epSort === 'asc' ? cmp : -cmp;
        });
        return list;
    }, [displayEpisodes, epSort]);
    const visibleEpisodes = sortedEpisodes.slice(epWinStart, epWinStart + epWinCount);

    // Dam bao tap dang xem luon nam trong cua so da render + cuon toi no
    // (vd mo link ?tap=tap-1156 trong khi dang sap xep 1->N: tap 1156 o vi tri 1155,
    // cua so se la 1101-1180 thay vi render het tu 1 toi 1156).
    useEffect(() => {
        if (!currentEpisode || sortedEpisodes.length === 0) return;
        const idx = sortedEpisodes.findIndex(e => e.slug === currentEpisode.slug);
        if (idx === -1) return;
        if (idx < epWinStart || idx >= epWinStart + epWinCount) {
            setEpWinStart(Math.max(0, Math.floor(idx / EP_PAGE) * EP_PAGE));
            setEpWinCount(EP_PAGE);
        }
        setJumpSlug(currentEpisode.slug);
    }, [currentEpisode, sortedEpisodes]);

    // Cuon khung danh sach tap toi tap vua nhay (chi cuon khung trong, khong cuon trang).
    useEffect(() => {
        if (!jumpSlug) return;
        const el = epBtnRefs.current[jumpSlug];
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            setJumpSlug(null);
        }
    }, [jumpSlug, epWinStart, epWinCount, sortedEpisodes]);

    const handleSearchEpisode = () => {
        const q = epQuery.trim();
        if (!q) { setEpSearchMsg(''); return; }
        const list = displayEpisodes?.server_data || [];
        const num = parseInt(q.replace(/\D/g, ''), 10);
        let found = null;
        if (!Number.isNaN(num)) found = list.find(e => epNumber(e) === num);
        if (!found) found = list.find(e => String(e.name).trim().toLowerCase() === q.toLowerCase());
        if (!found) { setEpSearchMsg(`Không tìm thấy tập "${q}"`); return; }
        setEpSearchMsg('');
        const idx = sortedEpisodes.findIndex(e => e.slug === found.slug);
        if (idx < epWinStart || idx >= epWinStart + epWinCount) {
            setEpWinStart(Math.max(0, Math.floor(idx / EP_PAGE) * EP_PAGE));
            setEpWinCount(EP_PAGE);
        }
        setJumpSlug(found.slug);
        handleChangeEpisode(found);
    };

    const handleToggleFavorite = () => {
        if (!localStorage.getItem('token')) {
            showToast("Vui lòng đăng nhập để lưu phim!");
            setTimeout(() => navigate('/login'), 1200);
            return;
        }
        setShowPlaylistModal(true);
    };

    if (loading) return <div className="min-h-screen bg-transparent flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--accent)]"></div></div>;
    if (!movie) return null;

    const nextEp = getNextEpisode();
    const bgImage = `${IMG_URL}${movie.poster_url || movie.thumb_url}`;
    const posterImg = `${IMG_URL}${movie.thumb_url || movie.poster_url}`;
    const pageTitle = `Xem phim ${movie.name} - Tập ${currentEpisode?.name} | PhimVietHay`;
    const ratingVal = Number(movie.tmdb?.vote_average || movie.vote_average || 0);
    const voteCount = movie.tmdb?.vote_count || 0;
    const cleanContent = String(movie.content || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();

    const renderEpisodesPanel = () => (
        <div className="bg-black/50 backdrop-blur-sm rounded-2xl border border-white/10 overflow-hidden flex flex-col max-h-[430px] lg:max-h-[500px] shadow-2xl">
            <div className="p-4 bg-white/5 border-b border-white/10 flex flex-col gap-3">
                <div className="flex justify-between items-center">
                    <h3 className="font-bold text-white flex items-center gap-2 text-sm uppercase tracking-wider"><FaList className="text-[var(--accent)]" /> Chọn Tập</h3>
                    <span className="text-xs text-gray-400 bg-white/10 px-2 py-0.5 rounded-full">{displayEpisodes?.server_data?.length || 0} tập</span>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setEpSort(epSort === 'asc' ? 'desc' : 'asc')}
                        title={epSort === 'asc' ? 'Đang xếp tăng dần 1 → N, bấm để đảo thành N → 1' : 'Đang xếp giảm dần N → 1, bấm để đảo thành 1 → N'}
                        className="flex items-center gap-1 px-2.5 py-2 text-[11px] font-bold rounded-lg bg-white/5 border border-white/10 text-gray-200 hover:bg-white/10 hover:text-white transition whitespace-nowrap"
                    >
                        {epSort === 'asc' ? <><FaSortAmountUp className="text-[var(--accent)]" /> 1 → N</> : <><FaSortAmountDown className="text-[var(--accent)]" /> N → 1</>}
                    </button>
                    <div className="flex flex-1 gap-1">
                        <input
                            type="text"
                            inputMode="numeric"
                            value={epQuery}
                            onChange={(e) => { setEpQuery(e.target.value); setEpSearchMsg(''); }}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSearchEpisode(); }}
                            placeholder="Tìm tập... (VD: 500)"
                            className="min-w-0 flex-1 bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white placeholder-gray-500 outline-none focus:border-[var(--accent)]"
                        />
                        <button onClick={handleSearchEpisode} title="Nhảy tới tập" className="px-3 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition flex items-center">
                            <FaSearch className="text-xs" />
                        </button>
                    </div>
                </div>
                {epSearchMsg && <p className="text-[11px] text-red-400 font-medium">{epSearchMsg}</p>}
                {episodes.length > 1 && (
                    <div className="flex flex-wrap gap-2 p-1 bg-black/20 rounded-lg">
                        {episodes.map((s, i) => (
                            <button key={i} onClick={() => setCurrentServer(i)} className={`px-3 py-1.5 text-[10px] font-bold rounded-md transition-all duration-300 flex-1 ${currentServer === i ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white shadow-md' : 'text-gray-400 hover:bg-white/10 hover:text-white'}`}>{s.server_name}</button>
                        ))}
                    </div>
                )}
            </div>
            <div ref={epListRef} className="flex-1 overflow-y-auto custom-scrollbar p-3 bg-black/20">
                {epWinStart > 0 && (
                    <button
                        onClick={() => { setEpWinStart(Math.max(0, epWinStart - EP_PAGE)); setEpWinCount(epWinCount + EP_PAGE); }}
                        className="mb-3 w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 hover:text-white transition"
                    >
                        ↑ Xem các tập trước
                    </button>
                )}
                <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-4 gap-2">
                    {visibleEpisodes.map((ep, idx) => {
                        const isActive = currentEpisode?.slug === ep.slug;
                        const isWatched = watchedEpisodes.includes(ep.slug);
                        return (
                            <button key={`${ep.slug}-${idx}`} ref={(el) => { if (el) epBtnRefs.current[ep.slug] = el; else delete epBtnRefs.current[ep.slug]; }} onClick={() => handleChangeEpisode(ep)} className={`relative h-10 rounded-lg text-xs font-bold transition-all duration-300 border overflow-hidden group ${isActive ? 'bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white border-[var(--accent)] shadow-[0_0_15px_rgba(220,38,38,0.4)] scale-105 z-10' : isWatched ? 'bg-gray-800/50 text-gray-500 border-white/5 hover:bg-gray-700/50' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white hover:border-white/30'}`}>
                                {isActive && <span className="absolute inset-0 bg-white/20 animate-pulse-slow mix-blend-overlay"></span>}
                                {ep.name}
                            </button>
                        );
                    })}
                </div>
                {epWinStart + epWinCount < sortedEpisodes.length && (
                    <button
                        onClick={() => setEpWinCount(epWinCount + EP_PAGE)}
                        className="mt-3 w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 hover:text-white transition"
                    >
                        Hiển thị thêm ({sortedEpisodes.length - epWinStart - epWinCount} tập còn lại)
                    </button>
                )}
            </div>
        </div>
    );

    return (
        <div className={`min-h-screen font-sans transition-colors duration-700 text-white overflow-x-hidden selection:bg-[var(--accent)] selection:text-white`}>
            <Helmet>
                <title>{pageTitle}</title>
                <meta name="description" content={`Xem phim ${movie.name} tập ${currentEpisode?.name} chất lượng cao.`} />
            </Helmet>

            {!isLightOff && (
                <div className="fixed inset-0 z-0 pointer-events-none">
                    <div className="absolute inset-0 bg-cover bg-center opacity-20 blur-2xl scale-105 transition-all duration-1000" style={{ backgroundImage: `url(${bgImage})` }} />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/80 to-black z-10" />
                </div>
            )}

            {toastMsg && <Toast message={toastMsg} onClose={() => setToastMsg('')} />}

            <SaveToPlaylistModal
                movie={movie}
                isOpen={showPlaylistModal}
                onClose={() => setShowPlaylistModal(false)}
                onStatusChange={({ isFavorite: favStatus }) => {
                    setIsFavorite(favStatus);
                    showToast(favStatus ? 'Đã thêm vào tủ phim ❤️' : 'Đã xóa khỏi tủ phim 💔');
                }}
            />
            <div className={`fixed inset-0 bg-black/98 z-40 transition-opacity duration-700 pointer-events-none ${isLightOff ? 'opacity-100' : 'opacity-0'}`} />

            <div className={`relative z-50 transition-all duration-700 ${isLightOff ? 'pt-10' : 'pt-24 pb-12'} container mx-auto px-0 md:px-4`} ref={playerRef}>
                <div className={`flex items-center gap-2 text-xs md:text-sm text-gray-400 mb-4 px-4 md:px-0 transition-opacity duration-500 ${isLightOff ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                    <Link to="/" className="hover:text-[var(--accent)] transition-colors flex items-center gap-1"><FaHome /> Trang chủ</Link>
                    <FaAngleRight className="text-gray-600 text-[10px]" />
                    {movie && <><Link to={`/phim/${movie.slug}`} className="hover:text-[var(--accent)] transition-colors line-clamp-1 max-w-[120px] md:max-w-none" title={movie.name}>{movie.name}</Link><FaAngleRight className="text-gray-600 text-[10px]" /></>}
                    <span className="text-white font-medium line-clamp-1 text-[var(--accent)]">{currentEpisode?.name ? `Đang xem Tập ${currentEpisode.name}` : 'Đang tải...'}</span>
                </div>

                <div className={`flex flex-col lg:flex-row gap-6 ${isTheater ? 'justify-center' : ''}`}>
                    <div className={`w-full ${isTheater || isLightOff ? 'lg:w-[100%]' : 'lg:w-[75%]'} transition-all duration-500`}>
                        <div ref={playerShellRef} className="relative w-full aspect-video bg-black md:rounded-xl overflow-hidden shadow-[0_0_50px_rgba(220,38,38,0.15)] ring-1 ring-white/10 md:ring-red-500/20 group z-20">
                            {currentEpisode ? (
                                (currentEpisode.is_nguonc || currentEpisode.link_embed?.includes('streamc') || currentEpisode.link_embed?.includes('nguonc')) ? (
                                    <iframe
                                        key={currentEpisode.link_embed}
                                        src={currentEpisode.link_embed}
                                        title={`${movie?.name || 'Phim'} — Tập ${currentEpisode.name}`}
                                        className="w-full h-full border-0 aspect-video"
                                        allowFullScreen
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        sandbox="allow-scripts allow-same-origin"
                                    />
                                ) : currentEpisode.link_embed ? (
                                    <>
                                        {/* DOM đúng template-embed.html (origin.js cần):
                                            #rp-player[data-hash] > .main-player > #player,
                                            #video_mask, #bc-player-boot; #player_top là
                                            sibling sau #rp-player. Chiều cao tường minh:
                                            aspect-ratio inline trên chính #rp-player
                                            (khung ngoài đã aspect-video) — không dùng
                                            h-full (DEFECT-1 ở TestPlayer). */}
                                        <div
                                            id="rp-player"
                                            className="bc-player-enter"
                                            data-hash={extractVideoHash(currentEpisode.link_embed)}
                                            style={{ aspectRatio: '16 / 9', height: 'auto', width: '100%' }}
                                        >
                                            <div className="main-player">
                                                <div id="player" />
                                            </div>
                                            <div id="video_mask" />
                                            <div className="bc-player-boot" id="bc-player-boot" role="status" aria-live="polite" aria-label="Loading">
                                                <div className="bc-load">
                                                    <svg className="bc-load-svg" viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
                                                        <circle className="bc-load-track" cx="40" cy="40" r="34" fill="none" />
                                                        <circle className="bc-load-arc" cx="40" cy="40" r="34" fill="none" pathLength="100" strokeDasharray="100" strokeDashoffset="100" />
                                                    </svg>
                                                    <div className="bc-load-pct">
                                                        <span className="bc-load-num" id="bc-load-num">0</span><span className="bc-load-unit">%</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div id="player_top" className="bc-chrome-enter">
                                            <div className="p_t-left">
                                                <div className="video-info">
                                                    <div className="name">{movie.name} — Tập {currentEpisode.name}</div>
                                                    <div className="info" />
                                                </div>
                                            </div>
                                            <div className="p_t-right line-center gap-3" />
                                        </div>
                                        {playerError && (
                                            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center">
                                                <p className="text-sm text-gray-200">{playerError}</p>
                                                <button onClick={() => setRetryTick((t) => t + 1)} className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)]">Thử lại</button>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="flex items-center justify-center h-full text-gray-400 bg-gray-900 px-6 text-center"><p>Tập này chưa có link phát. Thử đổi server khác bên phải.</p></div>
                                )
                            ) : <div className="flex items-center justify-center h-full text-gray-500 bg-gray-900"><p>Đang tải...</p></div>}

                            {/* Modal Xem Tiếp? (Phần 1 - Nằm trên player, mờ nền bằng video/poster phía sau) */}
                            {showResume && (
                                <div className="absolute inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[180] pointer-events-auto p-4 animate-fade-in">
                                    <div className="p-6 md:p-8 rounded-3xl bg-[#0a0e17]/95 border border-red-600/30 backdrop-blur-2xl shadow-2xl flex flex-col items-center max-w-[340px] w-full text-center">
                                        <img src={logoImg} className="h-9 mb-4 opacity-95 object-contain" alt="Logo" />
                                        <h3 className="text-white text-lg font-black mb-1 uppercase tracking-wider">Xem tiếp?</h3>
                                        <p className="text-gray-300 text-sm mb-6 text-center">
                                            Bạn đang dừng tại <span className="text-red-500 font-mono font-bold mx-1">{formatSeconds(resumeTime)}</span>
                                        </p>
                                        <div className="flex gap-3 w-full">
                                            <button 
                                                onClick={handleRestart} 
                                                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-bold transition-all"
                                            >
                                                XEM LẠI TỪ ĐẦU
                                            </button>
                                            <button 
                                                onClick={handleResume} 
                                                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-lg shadow-red-600/30"
                                            >
                                                TIẾP TỤC
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Hộp Đếm Ngược Auto-Next (đếm đúng theo thời gian phát còn lại của tập, tự tạm dừng khi pause/mạng yếu) */}
                            {showAutoNext && nextEp && (
                                <div 
                                    onClick={handleNextEpisodeNow}
                                    className="absolute bottom-20 md:bottom-24 right-4 z-[160] w-64 md:w-72 cursor-pointer group/next animate-in pointer-events-auto"
                                >
                                    <div className="bg-black/80 backdrop-blur-xl border border-white/15 rounded-xl overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.8)] transition-all duration-300 group-hover/next:bg-black/90 group-hover/next:border-red-500/60">
                                        <div className="p-3 flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-red-600/20 border border-red-600/40 flex items-center justify-center text-red-500 group-hover/next:bg-red-600 group-hover/next:text-white transition-colors duration-300 flex-shrink-0">
                                                <FaStepForward size={13} className="ml-0.5" />
                                            </div>
                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="text-[10px] text-gray-400 font-bold tracking-wider uppercase mb-0.5">
                                                    {autoNextPauseState === 'paused' ? (
                                                        <span className="text-amber-400">Tạm dừng · còn {autoNextCountdown}s</span>
                                                    ) : autoNextPauseState === 'buffering' ? (
                                                        <span className="text-amber-400">Đang tải · còn {autoNextCountdown}s</span>
                                                    ) : (
                                                        <>Tập sau trong <span className="text-red-400 font-bold">{autoNextCountdown}s</span></>
                                                    )}
                                                </div>
                                                <div className="text-sm text-white font-bold leading-tight truncate">
                                                    Tập {nextEp.name}
                                                </div>
                                            </div>
                                            <button 
                                                onClick={handleDismissAutoNext}
                                                className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors flex-shrink-0"
                                                title="Hủy tự động chuyển tập"
                                                aria-label="Đóng"
                                            >
                                                <FaTimes size={13} />
                                            </button>
                                        </div>
                                        {/* Thanh tiến trình đếm ngược theo đúng thời lượng còn lại */}
                                        <div className="h-[3px] bg-white/10 w-full">
                                            <div 
                                                className={`h-full transition-[width] duration-300 ease-linear ${
                                                    autoNextPauseState
                                                        ? 'bg-amber-400/80 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                                                        : 'bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.9)]'
                                                }`}
                                                style={{ width: `${autoNextWindow > 0 ? Math.max(0, Math.min(100, (autoNextCountdown / autoNextWindow) * 100)) : 0}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mt-0 md:mt-4 bg-gradient-to-r from-black/80 to-black/60 border-b md:border border-white/10 border-t-white/5 p-3 md:rounded-lg backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 shadow-lg">
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2 text-[var(--accent)] font-bold drop-shadow-[0_0_10px_rgba(220,38,38,0.5)]"><FaPlay className="text-sm" /><span className="text-sm uppercase tracking-wide">Tập: <span className="text-white ml-1">{currentEpisode?.name}</span></span></div>
                                {nextEp && <button onClick={() => handleChangeEpisode(nextEp)} className="flex items-center gap-1 text-xs font-bold text-white bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] hover:from-[var(--accent-hover)] hover:to-[var(--accent)] px-4 py-2 rounded-full transition-all shadow-md hover:shadow-red-600/30 animate-pulse-slow">Tiếp theo <FaStepForward /></button>}
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={handleToggleFavorite} className={`p-2.5 rounded-full transition-all ${isFavorite ? 'text-red-500 bg-red-500/10 hover:bg-red-500/20' : 'text-gray-300 hover:bg-white/10 hover:text-white'}`} title={isFavorite ? "Bỏ theo dõi" : "Theo dõi phim"}><FaHeart /></button>
                                <button onClick={() => setIsLightOff(!isLightOff)} className="p-2.5 rounded-full hover:bg-white/10 text-gray-300 transition-all" title="Tắt đèn"><FaLightbulb /></button>
                                <button onClick={() => setIsTheater(!isTheater)} className="p-2.5 rounded-full hover:bg-white/10 text-gray-300 hidden md:block transition-all" title="Rạp chiếu"><FaExpand /></button>
                                <button onClick={() => navigate(`/phim/${movie.slug}`)} className="p-2.5 rounded-full hover:bg-white/10 text-gray-300 transition-all" title="Chi tiết"><FaArrowLeft /></button>
                            </div>
                        </div>

                        {!isLightOff && currentEpisode?.link_embed && (
                            <p className="mt-2 px-1 text-[11px] text-gray-500">
                                {(currentEpisode.is_nguonc || currentEpisode.link_embed?.includes('streamc') || currentEpisode.link_embed?.includes('nguonc'))
                                    ? 'Đang phát qua máy chủ dự phòng Nguồn C (Sandbox an toàn đã chặn 100% quảng cáo nhảy tab).'
                                    : 'Đang phát bằng trình phát riêng — bấm “Tiếp theo” để chuyển tập. Nút “Bỏ qua giới thiệu”, chọn phụ đề và tốc độ nằm trong trình phát.'
                                }
                            </p>
                        )}

                        {!isDesktop && !isLightOff && (
                            <div className="mt-5 px-4 md:px-0">
                                {renderEpisodesPanel()}
                            </div>
                        )}

                        {!isLightOff && (
                            <div className="mt-6 md:mt-8 space-y-8 px-4 md:px-0">
                                <div className="bg-black/50 p-5 md:p-6 rounded-2xl border border-white/10 backdrop-blur-sm shadow-2xl relative overflow-hidden">
                                    <div className="absolute top-0 right-0 -mt-20 -mr-20 w-64 h-64 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(var(--accent-rgb, 220, 38, 38), 0.16) 0%, transparent 70%)' }}></div>
                                    <div className="flex flex-col sm:flex-row gap-5 md:gap-6 items-start relative z-10">
                                        {/* Poster thu gọn theo bố cục trang chi tiết */}
                                        <Link
                                            to={`/phim/${movie.slug}`}
                                            className="w-[120px] sm:w-[140px] md:w-[155px] shrink-0 mx-auto sm:mx-0 aspect-[2/3] rounded-xl overflow-hidden shadow-xl border border-white/15 bg-black/40 group/poster"
                                        >
                                            <img
                                                src={posterImg}
                                                alt={movie.name}
                                                className="w-full h-full object-cover group-hover/poster:scale-105 transition-transform duration-500"
                                            />
                                        </Link>

                                        {/* Thông tin & Tag cập nhật chính xác */}
                                        <div className="flex-1 min-w-0 w-full space-y-3.5 text-center sm:text-left">
                                            <div>
                                                <div className="flex flex-wrap justify-center sm:justify-start items-center gap-1.5 mb-2">
                                                    <span className="px-2.5 py-0.5 rounded bg-[var(--accent)] text-white text-[10px] font-bold uppercase tracking-wider shadow">
                                                        {movie.quality || 'HD'}
                                                    </span>
                                                    {movie.lang && (
                                                        <span className="px-2.5 py-0.5 rounded border border-white/15 bg-white/5 text-gray-200 text-[10px] font-bold uppercase">
                                                            {movie.lang}
                                                        </span>
                                                    )}
                                                    {movie.episode_current && (
                                                        <span className="px-2.5 py-0.5 rounded border border-white/15 bg-white/5 text-gray-200 text-[10px] font-bold">
                                                            {movie.episode_current}
                                                        </span>
                                                    )}
                                                </div>
                                                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-300 leading-tight">
                                                    {movie.name}
                                                </h1>
                                                {(movie.origin_name || movie.year) && (
                                                    <h2 className="text-xs sm:text-sm text-gray-400 italic mt-1 font-medium">
                                                        {movie.origin_name}{movie.year ? ` (${movie.year})` : ''}
                                                    </h2>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 text-xs font-semibold">
                                                <span className="flex items-center gap-1 bg-yellow-500/15 text-yellow-400 px-2.5 py-1 rounded-full border border-yellow-500/25 font-bold">
                                                    <FaStar /> <span className="text-white">{ratingVal > 0 ? ratingVal.toFixed(1) : 'N/A'}</span>
                                                    {voteCount > 0 && <span className="text-yellow-300/70 font-normal text-[11px]">({voteCount})</span>}
                                                </span>

                                                <Link
                                                    to={`/dien-dan?movie=${encodeURIComponent(movie.slug)}&movieName=${encodeURIComponent(movie.name)}`}
                                                    title="Điểm đánh giá từ Cộng đồng PhimVietHay"
                                                    style={{
                                                        backgroundColor: 'rgba(var(--accent-rgb, 229, 9, 20), 0.14)',
                                                        borderColor: 'rgba(var(--accent-rgb, 229, 9, 20), 0.42)',
                                                        color: 'var(--accent, #e50914)',
                                                    }}
                                                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold hover:opacity-90 transition"
                                                >
                                                    <img src="/logo.png" alt="PhimVietHay" className="w-3.5 h-3.5 object-contain shrink-0" />
                                                    <span className="text-white font-black">
                                                        {forumRating?.reviewCount > 0 ? `${forumRating.avgRating}/10` : 'Chưa có'}
                                                    </span>
                                                    <span className="text-[11px] font-semibold opacity-90">
                                                        {forumRating?.reviewCount > 0 ? `(${forumRating.reviewCount})` : 'Điểm PVH'}
                                                    </span>
                                                </Link>

                                                {movie.time && (
                                                    <span className="flex items-center gap-1 text-gray-300 bg-white/5 px-2.5 py-1 rounded-full border border-white/10">
                                                        <FaClock className="text-[var(--accent)]" /> {/^\d+$/.test(String(movie.time || '').trim()) ? `${String(movie.time).trim()} phút` : movie.time}
                                                    </span>
                                                )}
                                                {movie.country?.[0]?.name && (
                                                    movie.country[0].slug ? (
                                                        <Link
                                                            to={`/quoc-gia/${movie.country[0].slug}`}
                                                            className="flex items-center gap-1 text-gray-300 hover:text-white bg-white/5 hover:bg-white/15 px-2.5 py-1 rounded-full border border-white/10 transition"
                                                        >
                                                            <FaGlobe className="text-[var(--accent)]" /> {movie.country[0].name}
                                                        </Link>
                                                    ) : (
                                                        <span className="flex items-center gap-1 text-gray-300 bg-white/5 px-2.5 py-1 rounded-full border border-white/10">
                                                            <FaGlobe className="text-[var(--accent)]" /> {movie.country[0].name}
                                                        </span>
                                                    )
                                                )}
                                            </div>

                                            {Array.isArray(movie.category) && movie.category.length > 0 && (
                                                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5">
                                                    {movie.category.map((c) => {
                                                        const catSlug = c.slug || slugifyText(c.name);
                                                        return (
                                                            <Link
                                                                key={c.id || catSlug || c.name}
                                                                to={`/the-loai/${catSlug}`}
                                                                className="text-[11px] font-bold text-gray-300 bg-white/5 hover:bg-[var(--accent)]/20 hover:text-white hover:border-[var(--accent)]/50 px-2.5 py-1 rounded-full transition border border-white/10"
                                                            >
                                                                {c.name}
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {cleanContent && (
                                                <div className="text-left bg-black/25 rounded-xl p-3.5 border border-white/5">
                                                    <p className={`text-gray-300 text-xs sm:text-sm leading-relaxed ${infoExpanded ? '' : 'line-clamp-3'}`}>
                                                        {cleanContent}
                                                    </p>
                                                    {cleanContent.length > 220 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setInfoExpanded((v) => !v)}
                                                            className="mt-1.5 text-[11px] font-bold text-[var(--accent)] hover:opacity-80"
                                                        >
                                                            {infoExpanded ? 'Thu gọn' : 'Đọc thêm'}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                {/* Binh luan — lazy: chi mount (kem fetch /comments) khi sap vao viewport */}
                                <div ref={commentSectionRef}>
                                    {movie && currentEpisode && commentsVisible ? (
                                        <CommentSection movieSlug={movie.slug} episodeSlug={currentEpisode.slug} />
                                    ) : (
                                        <p className="text-sm text-gray-500 py-6 text-center">Đang tải bình luận...</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {!isTheater && !isLightOff && (
                        <div className={`w-full lg:w-[28%] flex flex-col gap-6 transition-all duration-700 ${isLightOff ? 'opacity-20 blur-sm' : 'opacity-100'} px-4 md:px-0`}>
                            {isDesktop && renderEpisodesPanel()}

                            {/* Phim tương tự — vòng 4 (23/11/2026): theo ảnh user gửi,
                                bỏ header chữ khô "Phim tương tự / Xem tất cả" và
                                lưới dọc 1 cột (vòng 3, 6 card 200px, panel ~2331px).
                                Thay bằng: (1) thẻ tiêu đề theme ở ĐẦU panel — cùng
                                kiểu thẻ tạp chí của MovieRow (ảnh nền + gradient
                                theme theo thể loại đầu của phim + tiêu đề lớn +
                                mô tả + nút "XEM TẤT CẢ →"), nhưng dạng BANNER
                                NGANG NGẮN (h ~150px) cho vừa chiều rộng sidebar
                                (~350px), không phải thẻ dọc cao 520px như trang
                                chủ; bấm cả thẻ đi tới /the-loai/<thể loại đầu>
                                như nút cũ. Ảnh nền: poster phim tương tự đầu
                                tiên (đã tải về), chưa có thì poster phim đang xem.
                                (2) lưới 2 CỘT bên dưới, đúng MovieCard chung
                                (poster + tên + badge HD/điểm/năm, hover popup
                                2s như trang chủ). Mỗi card ~153px ≈ cỡ card
                                mobile trang chủ (150px, MovieRow w-[150px]).
                                Số lượng giữ 6 phim (3 hàng): panel còn ~1,05k px
                                thay vì ~2,3k px; 8 phim (4 hàng) dài thêm ~300px
                                mà không thêm giá trị — đủ xem, không cuộn dài.
                                Vị trí (sidebar phải, dưới panel chọn tập), lazy
                                load + logic fetch (random page 1–5, xáo trộn)
                                giữ nguyên, không sửa. */}
                            <div ref={relatedSectionRef} className="bg-black/50 backdrop-blur-sm rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
                                {(() => {
                                    const catSlug = movie.category?.[0]?.slug;
                                    const theme = SECTION_THEMES[catSlug] || SECTION_THEMES['default'];
                                    const bannerBg = relatedMovies[0]?.thumb_url || movie.poster_url || movie.thumb_url;
                                    const goAll = () => { if (catSlug) navigate(`/the-loai/${catSlug}`); };
                                    return (
                                        <div
                                            onClick={goAll}
                                            role="button"
                                            aria-label="Xem tất cả phim tương tự"
                                            className={`relative h-[150px] overflow-hidden cursor-pointer group/banner bg-[#0a0e17] ${catSlug ? '' : 'cursor-default'}`}
                                        >
                                            <div
                                                className="absolute inset-0 bg-cover bg-center transition-all duration-1000 group-hover/banner:scale-110 opacity-80 group-hover/banner:opacity-100"
                                                style={{ backgroundImage: `url(${bannerBg})` }}
                                            />
                                            <div className={`absolute inset-0 bg-gradient-to-b ${theme.gradient} opacity-80 group-hover/banner:opacity-60 transition-opacity duration-500`} />
                                            <div className={`absolute top-0 left-0 w-full h-1 ${theme.borderTop}`} />
                                            <div className="absolute inset-0 p-4 flex flex-col z-10">
                                                <div className={`text-2xl mb-2 ${theme.accent} drop-shadow-md`}>{theme.icon}</div>
                                                <h3 className="text-[22px] font-black text-white leading-none uppercase drop-shadow-xl">Có thể bạn muốn xem</h3>
                                                <p className="text-xs text-gray-200 font-medium opacity-90 mt-2 line-clamp-1">{theme.desc}</p>
                                                {catSlug && (
                                                    <div className="pt-3 mt-auto border-t border-white/10 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
                                                        Xem tất cả
                                                        <span className={`w-6 h-6 rounded-full border border-white/40 flex items-center justify-center bg-white/10 ${theme.badgeBg} transition-colors`}>
                                                            <FaArrowRight size={8} />
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()}
                                <div className="p-3 bg-black/20">
                                    {relatedMovies.length > 0 ? (
                                        <div className="grid grid-cols-2 gap-3">
                                            {relatedMovies.slice(0, 6).map((m) => (
                                                <MovieCard key={m.slug} movie={m} />
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-gray-500 text-center py-4">Đang tải phim tương tự...</p>
                                    )}
                                </div>
                            </div>

                            {casts.length > 0 && (
                                <div className="bg-black/50 backdrop-blur-sm rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
                                    <div className="p-4 bg-white/5 border-b border-white/10"><h3 className="font-bold text-white flex items-center gap-2 text-sm uppercase tracking-wider"><FaUsers className="text-[var(--accent)]" /> Diễn viên</h3></div>
                                    <div className="p-3 max-h-[350px] overflow-y-auto custom-scrollbar bg-black/20">
                                        <div className="grid grid-cols-2 gap-3">
                                            {casts.map((actor, idx) => (
                                                <div key={idx} className="flex items-center gap-3 group cursor-pointer p-2 rounded-xl hover:bg-white/5 transition-all border border-transparent hover:border-white/10">
                                                    <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/10 group-hover:border-[var(--accent)] transition-all flex-shrink-0 bg-gray-800 shadow-sm">
                                                        {actor.profile_path ? <img src={getActorImg(actor.profile_path)} alt={actor.name} className="w-full h-full object-cover filter group-hover:brightness-110 transition-all" loading="lazy" /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400 font-bold">{actor.name.charAt(0)}</div>}
                                                    </div>
                                                    <div className="min-w-0"><p className="text-xs font-bold text-gray-200 truncate group-hover:text-red-400 transition-colors">{actor.name}</p><p className="text-[10px] text-gray-500 truncate">{actor.character || 'Diễn viên'}</p></div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {movie && (
                <WatchCompanion
                    movie={movie}
                    currentEpisode={currentEpisode}
                    isEmbedSource={Boolean(currentEpisode && (currentEpisode.is_nguonc || currentEpisode.link_embed?.includes('streamc') || currentEpisode.link_embed?.includes('nguonc')))}
                    subtitleUrl={activeSubtitleUrl}
                    playerShellRef={playerShellRef}
                />
            )}
        </div>
    );
};

export default WatchMovie;