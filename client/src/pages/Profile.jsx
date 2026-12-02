import React, { useEffect, useState, useRef, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { 
    FaUserCircle, FaSave, FaSignOutAlt, FaCamera, FaLock, FaIdCard, 
    FaHeart, FaCloudUploadAlt, FaCheckCircle, FaExclamationCircle, 
    FaImage, FaPen, FaTimes, FaPalette, FaUndo, FaCheck, FaCrown,
    FaEye, FaEyeSlash, FaPlay, FaSlidersH, FaChevronDown, FaChevronUp,
    FaArrowUp, FaArrowDown, FaPlus, FaTrash, FaLayerGroup, FaFont, FaList, FaMagic
} from 'react-icons/fa';

import MovieCard from '../components/movies/MovieCard';
import UserAvatar from '../components/common/UserAvatar';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { getFavorites, getCurrentUser, updateProfile, logout, toggleFavorite } from '../services/authService';
import { getRoleLabel } from '../utils/roleLabel';
import { HOME_ROWS } from '../config/menuRows';
import { useTheme, pickStorableTheme, optimizeWallpaperUrl } from '../context/ThemeContext';
import CompanionSettingsSection from '../components/companion/CompanionSettingsSection';
import { calculateLevel, AVATAR_FRAMES } from '../utils/levelUtils';
import { getPlaylists, getPlaylistMovies, removeMovieFromPlaylist } from '../services/playlistService';
import { getMenuData } from '../services/movieService';

const CLOUD_NAME = 'dffwgj4x3';
const UPLOAD_PRESET = 'phimviethay_preset';

const PRESET_AVATARS = [
    { name: 'Luffy', url: 'https://api.dicebear.com/9.x/adventurer/svg?seed=Luffy' },
    { name: 'Natra', url: 'https://api.dicebear.com/9.x/micah/svg?seed=Natra' },
    { name: 'Iron Man', url: 'https://api.dicebear.com/9.x/bottts/svg?seed=IronMan' },
    { name: 'Batman', url: 'https://api.dicebear.com/9.x/bottts/svg?seed=Batman' },
    { name: 'Cool Boy', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Felix' },
    { name: 'Cool Girl', url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Aneka' },
    { name: 'Cyberpunk', url: 'https://api.dicebear.com/9.x/identicon/svg?seed=Cyber' },
    { name: 'Cat', url: 'https://api.dicebear.com/9.x/fun-emoji/svg?seed=Cat' },
];

const PRESET_BANNERS = [
    { name: 'Rạp Phim Cổ Điển', url: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=1600&auto=format&fit=crop' },
    { name: 'Thành Phố Cyberpunk', url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=1600&auto=format&fit=crop' },
    { name: 'Không Gian Vũ Trụ', url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1600&auto=format&fit=crop' },
    { name: 'Hoàng Hôn Retro', url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1600&auto=format&fit=crop' },
    { name: 'Ánh Đèn Neon Sân Khấu', url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=1600&auto=format&fit=crop' },
];

const Toast = ({ type, message, onClose }) => {
    useEffect(() => { const timer = setTimeout(onClose, 3000); return () => clearTimeout(timer); }, [onClose]);
    const isSuccess = type === 'success';
    return (
        <div className={`fixed top-6 right-6 z-[300] flex items-center gap-4 px-6 py-4 rounded-xl border-l-4 backdrop-blur-md animate-fade-in-down transition-all shadow-2xl ${isSuccess ? 'bg-green-900/90 text-white border-green-500 shadow-green-900/30' : 'bg-red-900/90 text-white border-red-600 shadow-red-900/30'}`}>
            <div className={`p-1 rounded-full ${isSuccess ? 'bg-green-500/20' : 'bg-red-500/20'}`}>{isSuccess ? <FaCheckCircle className="text-xl text-green-400" /> : <FaExclamationCircle className="text-xl text-red-400" />}</div>
            <div>
                <h4 className={`font-bold text-sm uppercase tracking-wider ${isSuccess ? 'text-green-400' : 'text-red-400'}`}>{isSuccess ? 'Thành công' : 'Thông báo'}</h4>
                <p className="text-xs opacity-90 mt-0.5 text-gray-100">{message}</p>
            </div>
            <button onClick={onClose} className="ml-2 text-white/50 hover:text-white transition"><FaTimes /></button>
        </div>
    );
};

const FALLBACK_PRESETS = [
    { id: 'crimson', name: 'Đỏ Đô', accent: '#dc2626', background: '#0a0e17', surface: '#111827', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
    { id: 'ocean', name: 'Đại Dương', accent: '#3b82f6', background: '#081120', surface: '#0f1f38', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
    { id: 'violet', name: 'Tím Mộng', accent: '#8b5cf6', background: '#100a1e', surface: '#1d1338', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
    { id: 'emerald', name: 'Ngọc Lục', accent: '#10b981', background: '#07130f', surface: '#0d2118', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
    { id: 'amber', name: 'Hổ Phách', accent: '#f59e0b', background: '#171006', surface: '#241a08', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
    { id: 'rose', name: 'Hồng Đào', accent: '#f43f5e', background: '#180a10', surface: '#26101a', text: '#ffffff', textMuted: '#9ca3af', border: 'rgba(255,255,255,0.1)' },
];

const RADIUS_OPTIONS = [
    { id: 'round', label: 'Bo cong tròn (Round)' },
    { id: 'medium', label: 'Bo vừa (Medium)' },
    { id: 'square', label: 'Vuông góc (Square)' },
];
const BUTTON_SHAPE_OPTIONS = [
    { id: 'pill', label: 'Bo tròn (Pill)' },
    { id: 'rounded', label: 'Bo vừa (Rounded)' },
    { id: 'tech', label: 'Vuông góc (Tech)' },
];
const FONT_SIZE_OPTIONS = [
    { id: 'small', label: 'Nhỏ' },
    { id: 'medium', label: 'Vừa' },
    { id: 'large', label: 'Lớn' },
];
const DENSITY_OPTIONS = [
    { id: 'compact', label: 'Gọn' },
    { id: 'comfortable', label: 'Thoải mái' },
];

const PROGRESS_BAR_OPTIONS = [
    { id: 'accent', label: 'Theo màu chủ đạo', desc: 'Đồng bộ màu Accent' },
    { id: 'crimson', label: 'Đỏ Rạp Phim', desc: 'Cổ điển #e50914' },
    { id: 'cyberpunk', label: 'Tím Cyberpunk', desc: 'Gradient Neon Hồng-Tím' },
    { id: 'emerald', label: 'Xanh Emerald', desc: 'Mượt mà #10b981' },
    { id: 'gold', label: 'Vàng Kim Gold', desc: 'Hoàng gia #f59e0b' },
];

const OptionGroup = ({ label, options, value, onChange, accent }) => (
    <div>
        <p className="text-xs font-bold text-gray-500 uppercase mb-3">{label}</p>
        <div className="flex flex-wrap gap-2">
            {options.map((opt) => {
                const selected = value === opt.id;
                return (
                    <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange(opt.id)}
                        aria-pressed={selected}
                        className={`px-4 py-2.5 rounded-xl font-bold text-sm transition border ${selected ? 'text-white shadow-lg' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white'}`}
                        style={selected ? { backgroundColor: accent, borderColor: accent } : undefined}
                    >
                        {opt.label}
                    </button>
                );
            })}
        </div>
    </div>
);

const ToggleRow = ({ label, desc, checked, onChange, accent }) => (
    <div className="flex items-center justify-between gap-4 py-3">
        <div>
            <p className="font-bold text-sm text-white">{label}</p>
            {desc && <p className="text-xs text-gray-500 mt-0.5">{desc}</p>}
        </div>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className="relative shrink-0 w-12 h-6 rounded-full transition-colors"
            style={{ backgroundColor: checked ? accent : 'rgba(255,255,255,0.2)' }}
        >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[26px]' : 'left-0.5'}`} />
        </button>
    </div>
);

// Hộp xem trước giao diện trực quan (Live Preview Box)
const ThemePreviewBox = ({ theme, accent }) => {
    const cardRadiusClass = theme?.radius === 'round' ? 'rounded-2xl' : theme?.radius === 'square' ? 'rounded-none' : 'rounded-xl';
    const btnRadiusClass = theme?.buttonShape === 'rounded' ? 'rounded-xl' : theme?.buttonShape === 'tech' ? 'rounded-sm' : 'rounded-full';
    const pb = theme?.progressBar || 'accent';
    const pbColorStyle = pb === 'crimson' ? { backgroundColor: '#e50914' }
        : pb === 'cyberpunk' ? { background: 'linear-gradient(90deg, #ec4899, #8b5cf6)' }
        : pb === 'emerald' ? { backgroundColor: '#10b981' }
        : pb === 'gold' ? { backgroundColor: '#f59e0b' }
        : { backgroundColor: accent };
    const hasBg = Boolean(theme?.bgImage && theme.bgImage.trim());
    const optimizedPreviewBg = hasBg ? optimizeWallpaperUrl(theme.bgImage) : '';
    const dimRatio = Math.min(0.95, Math.max(0.2, (Number(theme?.bgDim ?? 75) || 75) / 100));

    return (
        <div
            className={`p-4 md:p-6 bg-[#0e1422]/90 border border-white/15 ${cardRadiusClass} shadow-2xl relative overflow-hidden backdrop-blur-2xl transition-all bg-cover bg-center`}
            style={hasBg ? {
                backgroundImage: `linear-gradient(rgba(10, 14, 23, ${dimRatio}), rgba(10, 14, 23, ${Math.min(0.98, dimRatio + 0.08)})), url("${optimizedPreviewBg.replace(/"/g, '%22')}")`
            } : undefined}
        >
            {/* Header mô phỏng */}
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10 mb-5">
                <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full animate-ping" style={{ backgroundColor: accent }}></span>
                    <span className="text-xs font-black tracking-wider uppercase text-white drop-shadow">Hộp Xem Trước Trực Quan</span>
                </div>
                <div className="flex items-center gap-2">
                    <button type="button" className={`px-2.5 py-1 ${btnRadiusClass} text-[10px] font-bold border transition flex items-center gap-1.5`} style={{ backgroundColor: `${accent}22`, borderColor: `${accent}55`, color: accent }}>
                        🎬 Playlist Mẫu
                    </button>
                    <span className="text-[10px] px-2.5 py-1 rounded-full font-mono font-bold tracking-wider border bg-white/5 border-white/10 text-gray-300">
                        Thời gian thực
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                {/* Mini Card Phim */}
                <div className={`sm:col-span-5 relative group overflow-hidden ${cardRadiusClass} border border-white/15 aspect-[2/3] max-h-56 mx-auto sm:mx-0 shadow-2xl bg-black`}>
                    <img 
                        src="https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=600&auto=format&fit=crop" 
                        alt="Preview Card" 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                    />
                    <div className="absolute top-2 left-2 flex gap-1">
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded text-white shadow uppercase" style={{ backgroundColor: accent }}>
                            HD
                        </span>
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent flex flex-col justify-end p-3.5">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded text-white self-start mb-1.5 shadow" style={{ backgroundColor: accent }}>
                            TẬP 12
                        </span>
                        <p className="text-xs font-black text-white truncate drop-shadow">Huyền Thoại Biển Sâu</p>
                        <p className="text-[10px] text-gray-300">Đang xem: 18:45 / 24:00</p>
                        {/* Thanh tiến trình trên card */}
                        <div className="w-full bg-white/20 h-1.5 rounded-full mt-2 overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-300" style={{ width: '78%', ...pbColorStyle }} />
                        </div>
                    </div>
                </div>

                {/* Mini Player Timeline & Controls */}
                <div className="sm:col-span-7 flex flex-col gap-3.5">
                    {/* Thanh player mô phỏng */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 shadow-inner">
                        <div className="flex items-center justify-between text-[11px] font-mono text-gray-300 mb-2 font-bold">
                            <span>18:45</span>
                            <span className="text-gray-400">24:00</span>
                        </div>
                        {/* Thanh seekbar */}
                        <div className="relative w-full h-2.5 bg-white/10 rounded-full cursor-pointer overflow-hidden">
                            <div className="absolute top-0 left-0 h-full rounded-full transition-all duration-300" style={{ width: '78%', ...pbColorStyle }} />
                        </div>
                        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/10">
                            <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] shadow" style={{ backgroundColor: accent }}>
                                    <FaPlay className="text-[9px] ml-0.5" />
                                </span>
                                <span className="text-[11px] font-bold text-gray-200">Trình phát PhimVietHay</span>
                            </div>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-gray-300">1080p FHD</span>
                        </div>
                    </div>

                    {/* Nút bấm mẫu theo buttonShape */}
                    <div className="flex gap-2">
                        <button 
                            type="button"
                            className={`flex-1 py-2.5 px-4 ${btnRadiusClass} font-bold text-xs text-white shadow-lg transition flex items-center justify-center gap-2 active:scale-95`}
                            style={{ backgroundColor: accent }}
                        >
                            <FaPlay className="text-[10px]" /> Xem tiếp
                        </button>
                        <button 
                            type="button"
                            className={`py-2.5 px-4 ${btnRadiusClass} font-bold text-xs bg-white/10 hover:bg-white/20 text-gray-200 border border-white/10 transition flex items-center gap-1.5 active:scale-95`}
                        >
                            <FaHeart className="text-xs text-red-500" /> Tủ phim
                        </button>
                    </div>

                    {/* Thông số màu sắc tóm tắt */}
                    <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-white/5">
                        <span>Card: <strong className="text-white capitalize">{theme?.radius || 'medium'}</strong></span>
                        <span>Nút: <strong className="text-white capitalize">{theme?.buttonShape || 'pill'}</strong></span>
                        <span>Màu: <strong className="text-white uppercase">{accent}</strong></span>
                    </div>
                </div>
            </div>
        </div>
    );
};

const AccordionSection = ({ icon: Icon, title, desc, isOpen, onToggle, accent, badge, children }) => (
    <div className={`border rounded-2xl transition-all duration-200 overflow-hidden ${isOpen ? 'bg-white/[0.04] border-white/20 shadow-xl' : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.04]'}`}>
        <button
            type="button"
            onClick={onToggle}
            className="w-full p-4 flex items-center justify-between gap-4 text-left transition select-none"
        >
            <div className="flex items-center gap-3.5 min-w-0">
                <span 
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 border transition-transform"
                    style={{ backgroundColor: `${accent}15`, borderColor: `${accent}40`, color: accent }}
                >
                    {Icon && <Icon />}
                </span>
                <div className="min-w-0">
                    <h4 className="font-bold text-sm text-white truncate flex items-center gap-2">
                        {title}
                        {badge && (
                            <span className="text-[10px] px-2 py-0.2 rounded-full font-normal border bg-white/5 border-white/10 text-gray-400">
                                {badge}
                            </span>
                        )}
                    </h4>
                    {desc && <p className="text-[11px] text-gray-400 truncate mt-0.5">{desc}</p>}
                </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider hidden sm:inline">
                    {isOpen ? 'Thu gọn' : 'Tùy chỉnh'}
                </span>
                <span className={`w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-180 text-white' : ''}`}>
                    <FaChevronDown size={11} />
                </span>
            </div>
        </button>
        {isOpen && (
            <div className="p-4 pt-2 border-t border-white/5 space-y-5 animate-fade-in">
                {children}
            </div>
        )}
    </div>
);

const ThemeSettings = ({ theme, setTheme, resetTheme, presets, onReset, onSave, onError }) => {
    const list = presets && presets.length > 0 ? presets : FALLBACK_PRESETS;
    const cleanSourceTheme = useMemo(() => pickStorableTheme(theme), [theme]);
    
    // Draft theme state: chỉ giữ các trường lưu được (không dính các key suy ra của resolveTheme)
    const [draftTheme, setDraftTheme] = useState(() => ({ ...cleanSourceTheme }));
    const [customAccent, setCustomAccent] = useState(draftTheme?.accent || '#dc2626');
    const [uploadingBg, setUploadingBg] = useState(false);
    const [savingTheme, setSavingTheme] = useState(false);
    const bgFileInputRef = useRef(null);
    const [openSections, setOpenSections] = useState({
        palette: true,
        wallpaper: false,
        homeRows: false,
        shape: false,
        player: false,
        typography: false,
        effects: false
    });

    // Đồng bộ lại draftTheme khi theme tải từ /auth/me hoàn tất
    const prevSourceJsonRef = useRef(JSON.stringify(cleanSourceTheme));
    useEffect(() => {
        const nextJson = JSON.stringify(cleanSourceTheme);
        if (nextJson !== prevSourceJsonRef.current) {
            prevSourceJsonRef.current = nextJson;
            setDraftTheme({ ...cleanSourceTheme });
            setCustomAccent(cleanSourceTheme?.accent || '#dc2626');
        }
    }, [cleanSourceTheme]);

    // Menu options cho thêm hàng (thể loại / quốc gia)
    const [availableGenres, setAvailableGenres] = useState([]);
    const [availableCountries, setAvailableCountries] = useState([]);
    const [selectedAddType, setSelectedAddType] = useState('the-loai');
    const [selectedAddSlug, setSelectedAddSlug] = useState('');

    useEffect(() => {
        getMenuData().then(data => {
            if (data) {
                setAvailableGenres(data.theLoai || []);
                setAvailableCountries(data.quocGia || []);
            }
        }).catch(() => {});
    }, []);

    const updateDraft = (updates) => {
        setDraftTheme(prev => ({ ...prev, ...updates }));
    };

    const toggleSection = (key) => {
        setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const hasChanges = useMemo(() => {
        if (!cleanSourceTheme || !draftTheme) return false;
        const keys = ['preset', 'accent', 'radius', 'buttonShape', 'progressBar', 'fontSize', 'density', 'animations', 'glass', 'bgImage', 'bgDim'];
        const changedBasic = keys.some(k => draftTheme[k] !== cleanSourceTheme[k]);
        const changedHidden = JSON.stringify(draftTheme.hiddenRows || []) !== JSON.stringify(cleanSourceTheme.hiddenRows || []);
        const changedCustom = JSON.stringify(draftTheme.customRows || null) !== JSON.stringify(cleanSourceTheme.customRows || null);
        return changedBasic || changedHidden || changedCustom;
    }, [draftTheme, cleanSourceTheme]);

    const handleUploadWallpaper = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            if (onError) onError('Ảnh nền quá lớn! Vui lòng chọn ảnh dưới 5MB.');
            return;
        }
        setUploadingBg(true);
        try {
            const data = new FormData();
            data.append('file', file);
            data.append('upload_preset', UPLOAD_PRESET);
            data.append('cloud_name', CLOUD_NAME);
            const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, data);
            if (res.data?.secure_url) {
                updateDraft({ bgImage: res.data.secure_url });
            }
        } catch {
            if (onError) onError('Không tải được ảnh nền lên máy chủ. Vui lòng thử lại hoặc dán URL ảnh.');
        } finally {
            setUploadingBg(false);
            if (bgFileInputRef.current) bgFileInputRef.current.value = '';
        }
    };

    const handleSelectPreset = (preset) => {
        updateDraft({ preset: preset.id, accent: preset.accent });
        setCustomAccent(preset.accent);
    };

    const handleApplyCustomAccent = () => {
        if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(customAccent)) {
            updateDraft({ preset: 'custom', accent: customAccent });
        }
    };

    // Quản lý Home Rows
    const currentRows = useMemo(() => {
        if (Array.isArray(draftTheme?.customRows) && draftTheme.customRows.length > 0) {
            return draftTheme.customRows;
        }
        const hidden = draftTheme?.hiddenRows || [];
        return HOME_ROWS.map(r => ({
            title: r.title,
            slug: r.slug,
            type: r.type,
            enabled: !hidden.includes(r.slug)
        }));
    }, [draftTheme]);

    const handleMoveRow = (index, dir) => {
        const targetIdx = index + dir;
        if (targetIdx < 0 || targetIdx >= currentRows.length) return;
        const newRows = [...currentRows];
        const [moved] = newRows.splice(index, 1);
        newRows.splice(targetIdx, 0, moved);
        updateDraft({ customRows: newRows });
    };

    const handleToggleRowEnabled = (index) => {
        const newRows = currentRows.map((r, i) => i === index ? { ...r, enabled: !r.enabled } : r);
        updateDraft({ customRows: newRows });
    };

    const handleRemoveRow = (index) => {
        const newRows = currentRows.filter((_, i) => i !== index);
        updateDraft({ customRows: newRows });
    };

    const handleAddRow = () => {
        if (!selectedAddSlug) return;
        const pool = selectedAddType === 'the-loai' ? availableGenres : availableCountries;
        const found = pool.find(item => item.slug === selectedAddSlug);
        if (!found) return;

        if (currentRows.some(r => r.slug === found.slug)) {
            return;
        }

        const newRow = {
            title: `Phim ${found.name}`,
            slug: found.slug,
            type: selectedAddType,
            enabled: true
        };
        updateDraft({ customRows: [...currentRows, newRow] });
        setSelectedAddSlug('');
    };

    const handleResetRows = () => {
        updateDraft({
            customRows: HOME_ROWS.map(r => ({ title: r.title, slug: r.slug, type: r.type, enabled: true })),
            hiddenRows: []
        });
    };

    const handleSaveTheme = async () => {
        setSavingTheme(true);
        try {
            const payload = pickStorableTheme(draftTheme);
            await setTheme(payload, { immediate: true });
            if (onSave) onSave('Đã lưu và đồng bộ giao diện theo tài khoản thành công!');
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || 'Không thể lưu giao diện lên tài khoản.';
            if (onError) onError(msg);
        } finally {
            setSavingTheme(false);
        }
    };

    const handleCancelChanges = () => {
        setDraftTheme({ ...cleanSourceTheme });
        setCustomAccent(cleanSourceTheme?.accent || '#dc2626');
    };

    const accent = draftTheme?.accent || '#dc2626';

    return (
        <div className="space-y-6">
            {/* Thanh thông báo & Nút Lưu thay đổi (Chọn rồi Lưu) */}
            <div className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col sm:flex-row items-center justify-between gap-3.5 ${hasChanges ? 'bg-gradient-to-r from-white/10 to-white/5 border-white/30 shadow-2xl ring-1 ring-white/20' : 'bg-white/5 border-white/10'}`}>
                <div>
                    <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${hasChanges ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                        <p className="font-bold text-sm text-white">
                            {hasChanges ? 'Bạn có thay đổi chưa lưu' : 'Giao diện đã đồng bộ'}
                        </p>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                        {hasChanges ? 'Xem trước ở hộp bên dưới. Nhấn "Lưu thay đổi" để áp dụng lên toàn trang.' : 'Thay đổi các mục bên dưới để tùy chỉnh giao diện trang web theo sở thích.'}
                    </p>
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    {hasChanges && (
                        <button
                            type="button"
                            onClick={handleCancelChanges}
                            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-300 font-bold text-xs transition border border-white/10"
                        >
                            Hủy
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={!hasChanges || savingTheme}
                        onClick={handleSaveTheme}
                        className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs shadow-lg transition flex items-center justify-center gap-2 text-white ${hasChanges ? 'hover:scale-105 active:scale-95 shadow-red-900/30' : 'opacity-40 cursor-not-allowed'}`}
                        style={{ backgroundColor: accent }}
                    >
                        <FaCheck size={11} /> {savingTheme ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </button>
                </div>
            </div>

            {/* Hộp xem trước trực quan (Live Preview Box) */}
            <ThemePreviewBox theme={draftTheme} accent={accent} />

            {/* Danh sách các mục cài đặt dạng Accordion bật/tắt thu gọn */}
            <div className="space-y-3.5">
                {/* 1. Accordion Bảng màu & Preset */}
                <AccordionSection
                    icon={FaPalette}
                    title="Bảng màu & Preset sắc thái"
                    desc="Chọn màu chủ đạo (Accent) tạo điểm nhấn nút bấm, viền thẻ và hiệu ứng"
                    isOpen={openSections.palette}
                    onToggle={() => toggleSection('palette')}
                    accent={accent}
                    badge={draftTheme?.preset}
                >
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {list.map((p) => {
                            const active = draftTheme?.preset === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => handleSelectPreset(p)}
                                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${active ? 'bg-white/10 border-white text-white shadow-lg' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'}`}
                                >
                                    <span className="w-5 h-5 rounded-full shrink-0 shadow" style={{ backgroundColor: p.accent }} />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-sm truncate">{p.name}</p>
                                    </div>
                                    {active && <FaCheck className="text-xs shrink-0 text-white" />}
                                </button>
                            );
                        })}
                    </div>

                    {/* Tự chọn mã màu Hex */}
                    <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Tự chọn mã màu HEX tùy ý:</p>
                        <div className="flex items-center gap-3">
                            <input
                                type="color"
                                value={customAccent}
                                onChange={(e) => setCustomAccent(e.target.value)}
                                className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0 shrink-0"
                            />
                            <input
                                type="text"
                                value={customAccent}
                                onChange={(e) => setCustomAccent(e.target.value)}
                                placeholder="#e50914"
                                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:border-white/30 outline-none"
                            />
                            <button
                                type="button"
                                onClick={handleApplyCustomAccent}
                                className="px-4 py-2 rounded-lg font-bold text-xs text-white transition active:scale-95 shrink-0 shadow"
                                style={{ backgroundColor: accent }}
                            >
                                Thử màu
                            </button>
                        </div>
                    </div>
                </AccordionSection>

                {/* 1b. Accordion Hình nền chính trang web (Wallpaper) */}
                <AccordionSection
                    icon={FaImage}
                    title="Hình nền chính của trang (Wallpaper)"
                    desc="Tải ảnh riêng hoặc dán link ảnh làm hình nền xuyên suốt toàn website"
                    isOpen={openSections.wallpaper}
                    onToggle={() => toggleSection('wallpaper')}
                    accent={accent}
                    badge={draftTheme?.bgImage ? 'Đang dùng ảnh' : 'Mặc định'}
                >
                    <div className="space-y-4">
                        {/* Tải ảnh từ thiết bị */}
                        <div
                            onClick={() => !uploadingBg && bgFileInputRef.current?.click()}
                            className="border-2 border-dashed border-white/20 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer hover:border-white/50 hover:bg-white/5 transition group text-center"
                        >
                            <FaCloudUploadAlt className="text-2xl text-gray-400 group-hover:text-white mb-1.5" />
                            <p className="text-xs font-bold text-gray-200">
                                {uploadingBg ? 'Đang tải ảnh nền lên...' : 'Chọn ảnh nền từ máy tính / điện thoại (tối đa 5MB)'}
                            </p>
                            <input
                                ref={bgFileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleUploadWallpaper}
                            />
                        </div>

                        {/* Nhập URL ảnh trực tiếp */}
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Hoặc dán link ảnh nền (URL):</p>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="url"
                                    value={draftTheme?.bgImage || ''}
                                    onChange={(e) => updateDraft({ bgImage: e.target.value })}
                                    placeholder="https://example.com/wallpaper.jpg"
                                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                                />
                                {draftTheme?.bgImage && (
                                    <button
                                        type="button"
                                        onClick={() => updateDraft({ bgImage: '' })}
                                        className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/40 border border-red-500/30 text-red-300 font-bold text-xs transition shrink-0"
                                    >
                                        Gỡ hình nền
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Kho ảnh nền mẫu có sẵn */}
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Hoặc chọn nhanh hình nền mẫu:</p>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {PRESET_BANNERS.map((b, idx) => {
                                    const active = draftTheme?.bgImage === b.url;
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => updateDraft({ bgImage: b.url })}
                                            className={`relative aspect-video rounded-xl overflow-hidden border-2 transition ${active ? 'border-white scale-[1.02] shadow-lg' : 'border-white/10 hover:border-white/30'}`}
                                        >
                                            <img src={b.url} alt={b.name} className="w-full h-full object-cover" />
                                            <div className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white truncate">
                                                {b.name}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Độ tối lớp phủ */}
                        {draftTheme?.bgImage && (
                            <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
                                <div className="flex items-center justify-between text-xs mb-2">
                                    <span className="font-bold text-gray-300">Độ tối lớp phủ (giúp chữ luôn dễ đọc)</span>
                                    <span className="font-mono font-bold text-white">{draftTheme?.bgDim ?? 75}%</span>
                                </div>
                                <input
                                    type="range"
                                    min="30"
                                    max="95"
                                    step="5"
                                    value={draftTheme?.bgDim ?? 75}
                                    onChange={(e) => updateDraft({ bgDim: Number(e.target.value) })}
                                    className="w-full accent-[var(--accent)] cursor-pointer"
                                />
                            </div>
                        )}
                    </div>
                </AccordionSection>

                {/* 2. Accordion Sắp xếp hàng ưu tiên Trang Chủ */}
                <AccordionSection
                    icon={FaList}
                    title="Sắp xếp hàng ưu tiên Trang Chủ"
                    desc="Tự chọn thể loại/quốc gia và sắp xếp hàng yêu thích lên vị trí đầu"
                    isOpen={openSections.homeRows}
                    onToggle={() => toggleSection('homeRows')}
                    accent={accent}
                    badge={`${currentRows.filter(r => r.enabled).length} hàng đang hiện`}
                >
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-xs text-gray-400">
                                Dùng nút <strong>↑</strong> và <strong>↓</strong> để di chuyển hàng phim mong muốn lên đầu trang chủ.
                            </p>
                            <button
                                type="button"
                                onClick={handleResetRows}
                                className="text-[11px] font-bold text-gray-400 hover:text-white transition underline"
                            >
                                Đặt lại gốc
                            </button>
                        </div>

                        {/* Danh sách các hàng có thể sắp xếp */}
                        <div className="space-y-2">
                            {currentRows.map((row, idx) => (
                                <div 
                                    key={row.slug + idx}
                                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${row.enabled ? 'bg-white/5 border-white/10' : 'bg-black/30 border-white/5 opacity-50'}`}
                                >
                                    {/* Nút điều hướng thứ tự */}
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => handleMoveRow(idx, -1)}
                                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-gray-300 disabled:opacity-20 disabled:hover:bg-white/5 transition"
                                            title="Đưa lên trên"
                                        >
                                            <FaArrowUp size={10} />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === currentRows.length - 1}
                                            onClick={() => handleMoveRow(idx, 1)}
                                            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-gray-300 disabled:opacity-20 disabled:hover:bg-white/5 transition"
                                            title="Đưa xuống dưới"
                                        >
                                            <FaArrowDown size={10} />
                                        </button>
                                    </div>

                                    {/* Tên hàng & Loại */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-white truncate">
                                                {row.title}
                                            </span>
                                            <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-white/10 text-gray-300 shrink-0">
                                                {row.type === 'quoc-gia' ? 'Quốc gia' : row.type === 'the-loai' ? 'Thể loại' : 'Danh mục'}
                                            </span>
                                            {idx === 0 && (
                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                                                    Ưu tiên số 1
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bật/Tắt & Xóa */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleRowEnabled(idx)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${row.enabled ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-gray-800 border-white/10 text-gray-500'}`}
                                        >
                                            {row.enabled ? 'Hiện' : 'Ẩn'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveRow(idx)}
                                            className="w-7 h-7 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 flex items-center justify-center transition border border-red-500/30"
                                            title="Xóa khỏi danh sách"
                                        >
                                            <FaTrash size={10} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Thêm hàng thể loại/quốc gia mới */}
                        <div className="mt-4 p-3.5 bg-black/40 border border-white/10 rounded-xl space-y-3">
                            <p className="text-xs font-bold text-gray-300 flex items-center gap-1.5">
                                <FaPlus size={10} className="text-emerald-400" /> Thêm hàng mới vào Trang Chủ:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                <select
                                    value={selectedAddType}
                                    onChange={(e) => { setSelectedAddType(e.target.value); setSelectedAddSlug(''); }}
                                    className="sm:col-span-4 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                                >
                                    <option value="the-loai" className="bg-[#111] text-white">Thể loại phim</option>
                                    <option value="quoc-gia" className="bg-[#111] text-white">Quốc gia sản xuất</option>
                                </select>

                                <select
                                    value={selectedAddSlug}
                                    onChange={(e) => setSelectedAddSlug(e.target.value)}
                                    className="sm:col-span-6 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                                >
                                    <option value="" className="bg-[#111] text-gray-400">-- Chọn danh mục cần thêm --</option>
                                    {(selectedAddType === 'the-loai' ? availableGenres : availableCountries)
                                        .filter(item => !currentRows.some(r => r.slug === item.slug))
                                        .map(item => (
                                            <option key={item.slug} value={item.slug} className="bg-[#111] text-white">
                                                {item.name}
                                            </option>
                                        ))
                                    }
                                </select>

                                <button
                                    type="button"
                                    disabled={!selectedAddSlug}
                                    onClick={handleAddRow}
                                    className="sm:col-span-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow"
                                >
                                    <FaPlus size={10} /> Thêm
                                </button>
                            </div>
                        </div>
                    </div>
                </AccordionSection>

                {/* 3. Accordion Kiểu dáng Card & Nút bấm */}
                <AccordionSection
                    icon={FaLayerGroup}
                    title="Kiểu dáng Card Phim & Nút bấm"
                    desc="Tùy biến góc bo riêng biệt cho Card phim và các Nút/Playlist"
                    isOpen={openSections.shape}
                    onToggle={() => toggleSection('shape')}
                    accent={accent}
                    badge={`${draftTheme?.radius || 'medium'} / ${draftTheme?.buttonShape || 'pill'}`}
                >
                    <div className="space-y-4">
                        <OptionGroup 
                            label="Kiểu dáng Card Phim" 
                            options={RADIUS_OPTIONS} 
                            value={draftTheme?.radius || 'medium'} 
                            onChange={(v) => updateDraft({ radius: v })} 
                            accent={accent} 
                        />
                        <OptionGroup 
                            label="Kiểu dáng Nút bấm & Playlist" 
                            options={BUTTON_SHAPE_OPTIONS} 
                            value={draftTheme?.buttonShape || 'pill'} 
                            onChange={(v) => updateDraft({ buttonShape: v })} 
                            accent={accent} 
                        />
                    </div>
                </AccordionSection>

                {/* 4. Accordion Thanh tiến trình Player */}
                <AccordionSection
                    icon={FaPlay}
                    title="Thanh tiến trình trình phát (Video Player)"
                    desc="Tùy biến dải màu hiển thị khi bạn xem phim trên player"
                    isOpen={openSections.player}
                    onToggle={() => toggleSection('player')}
                    accent={accent}
                    badge={draftTheme?.progressBar || 'accent'}
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {PROGRESS_BAR_OPTIONS.map((opt) => {
                            const selected = (draftTheme?.progressBar || 'accent') === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => updateDraft({ progressBar: opt.id })}
                                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${selected ? 'bg-white/10 text-white shadow-lg' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'}`}
                                    style={selected ? { borderColor: accent } : undefined}
                                >
                                    <span 
                                        className="w-4 h-4 rounded-full shrink-0 shadow"
                                        style={{
                                            backgroundColor: opt.id === 'crimson' ? '#e50914'
                                                : opt.id === 'cyberpunk' ? '#ec4899'
                                                : opt.id === 'emerald' ? '#10b981'
                                                : opt.id === 'gold' ? '#f59e0b'
                                                : accent
                                        }}
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-sm truncate">{opt.label}</p>
                                        <p className="text-[11px] text-gray-500">{opt.desc}</p>
                                    </div>
                                    {selected && <FaCheck className="text-xs text-white" />}
                                </button>
                            );
                        })}
                    </div>
                </AccordionSection>

                {/* 5. Accordion Cỡ chữ & Mật độ */}
                <AccordionSection
                    icon={FaFont}
                    title="Cỡ chữ & Mật độ hiển thị"
                    desc="Điều chỉnh kích thước chữ toàn hệ thống và khoảng cách giữa các thẻ phim"
                    isOpen={openSections.typography}
                    onToggle={() => toggleSection('typography')}
                    accent={accent}
                >
                    <div className="space-y-4">
                        <OptionGroup 
                            label="Cỡ chữ toàn hệ thống" 
                            options={FONT_SIZE_OPTIONS} 
                            value={draftTheme?.fontSize || 'medium'} 
                            onChange={(v) => updateDraft({ fontSize: v })} 
                            accent={accent} 
                        />
                        <OptionGroup 
                            label="Mật độ hiển thị lưới phim" 
                            options={DENSITY_OPTIONS} 
                            value={draftTheme?.density || 'comfortable'} 
                            onChange={(v) => updateDraft({ density: v })} 
                            accent={accent} 
                        />
                    </div>
                </AccordionSection>

                {/* 6. Accordion Hiệu ứng */}
                <AccordionSection
                    icon={FaMagic}
                    title="Hiệu ứng chuyển động & Kính mờ"
                    desc="Bật tắt animation mượt và hiệu ứng nền trong suốt Glassmorphism"
                    isOpen={openSections.effects}
                    onToggle={() => toggleSection('effects')}
                    accent={accent}
                >
                    <div className="space-y-1">
                        <ToggleRow 
                            label="Animation mượt" 
                            desc="Hiệu ứng chuyển động khi chuyển slide, hover card" 
                            checked={draftTheme?.animations !== false} 
                            onChange={(v) => updateDraft({ animations: v })} 
                            accent={accent} 
                        />
                        <ToggleRow 
                            label="Hiệu ứng kính mờ (Glassmorphism)" 
                            desc="Nền mờ trên dropdown, popup và thanh công cụ" 
                            checked={draftTheme?.glass !== false} 
                            onChange={(v) => updateDraft({ glass: v })} 
                            accent={accent} 
                        />
                    </div>
                </AccordionSection>
            </div>

            {/* Nút đặt lại mặc định & Lưu thay đổi ở cuối */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => { resetTheme(); if (onReset) onReset(); }}
                    className="bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-white font-bold py-2.5 px-4 rounded-xl transition flex items-center gap-2 active:scale-95 text-xs"
                >
                    <FaUndo className="text-xs" /> Đặt lại mặc định toàn bộ
                </button>
                {hasChanges && (
                    <button
                        type="button"
                        disabled={savingTheme}
                        onClick={handleSaveTheme}
                        className="px-6 py-2.5 rounded-xl font-bold text-xs shadow-lg transition flex items-center gap-2 text-white hover:scale-105 active:scale-95 disabled:opacity-50"
                        style={{ backgroundColor: accent }}
                    >
                        <FaCheck size={11} /> {savingTheme ? 'Đang lưu...' : 'Lưu & Áp dụng ngay'}
                    </button>
                )}
            </div>
        </div>
    );
};

const Profile = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(getCurrentUser());
    const [favorites, setFavorites] = useState([]);
    const [loadingFavs, setLoadingFavs] = useState(true);
    const [showEdit, setShowEdit] = useState(false);
    useLockBodyScroll(showEdit);
    const [activeTab, setActiveTab] = useState('info');
    const [isSaving, setIsSaving] = useState(false);
    const [formData, setFormData] = useState({ 
        fullname: '', 
        avatar: '', 
        banner_url: '',
        is_public: true,
        current_frame: 'default',
        currentPassword: '',
        newPassword: '', 
        confirmPassword: '' 
    });
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedBannerFile, setSelectedBannerFile] = useState(null);
    const [toast, setToast] = useState(null);
    const fileInputRef = useRef(null);
    const bannerInputRef = useRef(null);

    const themeApi = useTheme();
    const theme = themeApi?.rawTheme || themeApi?.theme;
    const setTheme = themeApi?.setTheme || (() => {});
    const resetTheme = themeApi?.resetTheme || (() => {});
    const themePresets = themeApi?.presets || [];

    const [playlists, setPlaylists] = useState([]);
    const [activePlaylistTab, setActivePlaylistTab] = useState('favorites');
    const [playlistMovies, setPlaylistMovies] = useState([]);
    const [loadingPlaylistMovies, setLoadingPlaylistMovies] = useState(false);

    const fetchFavs = async () => {
        try {
            const data = await getFavorites();
            const mappedData = data.map(item => ({
                _id: item.id, slug: item.movie_slug, name: item.movie_name, thumb_url: item.movie_thumb,
                quality: item.movie_quality || 'HD', year: item.movie_year || '2024',
                episode_current: item.episode_current || null,
                refreshEpisode: true,
                vote_average: item.vote_average ? parseFloat(item.vote_average) : 0, origin_name: 'Đã lưu'
            }));
            setFavorites(mappedData || []);
        } catch (e) { console.error(e); } finally { setLoadingFavs(false); }
    };

    const fetchPlaylists = async () => {
        try {
            const data = await getPlaylists();
            setPlaylists(data || []);
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        if (!user) { navigate('/login'); return; }
        setFormData(prev => ({ 
            ...prev, 
            fullname: user.fullname || user.username || '', 
            avatar: user.avatar || '',
            banner_url: user.banner_url || '',
            is_public: user.is_public !== undefined ? Boolean(user.is_public) : true,
            current_frame: user.current_frame || 'default'
        }));
        fetchFavs();
        fetchPlaylists();
    }, [user, navigate]);

    useEffect(() => {
        if (activePlaylistTab === 'favorites') return;
        setLoadingPlaylistMovies(true);
        getPlaylistMovies(activePlaylistTab)
            .then(res => {
                const mapped = (res?.movies || []).map(m => ({
                    _id: m.id,
                    slug: m.movie_slug,
                    name: m.movie_name,
                    thumb_url: m.movie_thumb,
                    quality: m.movie_quality || 'HD',
                    year: m.movie_year || '2024',
                    episode_current: m.episode_current || null,
                    refreshEpisode: true,
                    vote_average: m.vote_average ? parseFloat(m.vote_average) : 0,
                    origin_name: 'Đã lưu'
                }));
                setPlaylistMovies(mapped);
            })
            .catch(e => console.error(e))
            .finally(() => setLoadingPlaylistMovies(false));
    }, [activePlaylistTab]);

    const handleRemove = async (movie) => {
        if (activePlaylistTab === 'favorites') {
            const prev = favorites;
            setFavorites(prev.filter((m) => m._id !== movie._id));
            try {
                await toggleFavorite({ slug: movie.slug });
                setToast({ type: 'success', message: `Đã gỡ "${movie.name}" khỏi tủ phim.` });
            } catch {
                setFavorites(prev);
                setToast({ type: 'error', message: 'Không gỡ được phim, vui lòng thử lại.' });
            }
        } else {
            const prev = playlistMovies;
            setPlaylistMovies(prev.filter((m) => m.slug !== movie.slug));
            try {
                await removeMovieFromPlaylist(activePlaylistTab, movie.slug);
                setPlaylists(prevList => prevList.map(p => 
                    p.id === activePlaylistTab ? { ...p, movie_count: Math.max(0, (p.movie_count || 1) - 1) } : p
                ));
                setToast({ type: 'success', message: `Đã gỡ "${movie.name}" khỏi danh sách.` });
            } catch {
                setPlaylistMovies(prev);
                setToast({ type: 'error', message: 'Không gỡ được phim, vui lòng thử lại.' });
            }
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) { setToast({ type: 'error', message: 'Ảnh quá lớn! Vui lòng chọn ảnh dưới 5MB.' }); return; }
            const previewUrl = URL.createObjectURL(file);
            setFormData(prev => ({ ...prev, avatar: previewUrl }));
            setSelectedFile(file);
        }
    };

    const handleBannerUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) { setToast({ type: 'error', message: 'Ảnh bìa quá lớn! Vui lòng chọn ảnh dưới 5MB.' }); return; }
            const previewUrl = URL.createObjectURL(file);
            setFormData(prev => ({ ...prev, banner_url: previewUrl }));
            setSelectedBannerFile(file);
        }
    };

    const uploadImageToCloudinary = async (file) => {
        const data = new FormData();
        data.append("file", file); data.append("upload_preset", UPLOAD_PRESET); data.append("cloud_name", CLOUD_NAME);
        try {
            const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, data);
            return res.data.secure_url;
        } catch { throw new Error("Lỗi khi tải ảnh lên máy chủ."); }
    };

    const handleUpdate = async (e) => {
        if (e) e.preventDefault();
        if (formData.newPassword) {
            if (!formData.currentPassword) {
                setToast({ type: 'error', message: 'Vui lòng nhập mật khẩu hiện tại!' });
                return;
            }
            if (formData.newPassword !== formData.confirmPassword) { 
                setToast({ type: 'error', message: 'Mật khẩu nhập lại không khớp!' }); 
                return; 
            }
        }
        setIsSaving(true);
        try {
            let finalAvatarUrl = formData.avatar;
            if (selectedFile) finalAvatarUrl = await uploadImageToCloudinary(selectedFile);

            let finalBannerUrl = formData.banner_url;
            if (selectedBannerFile) finalBannerUrl = await uploadImageToCloudinary(selectedBannerFile);

            const dataToSend = { 
                fullname: formData.fullname, 
                avatar: finalAvatarUrl,
                banner_url: finalBannerUrl,
                is_public: formData.is_public ? 1 : 0,
                current_frame: formData.current_frame,
                ...(formData.newPassword && { 
                    currentPassword: formData.currentPassword,
                    password: formData.newPassword 
                }) 
            };
            const res = await updateProfile(dataToSend);
            setUser(res.user); 
            setShowEdit(false); 
            setSelectedFile(null); 
            setSelectedBannerFile(null);
            setToast({ type: 'success', message: 'Cập nhật hồ sơ thành công!' });
        } catch (error) {
            setToast({ type: 'error', message: error.message || "Có lỗi xảy ra khi cập nhật hồ sơ" });
        } finally { setIsSaving(false); }
    };

    const handleSelectFrame = async (frameId) => {
        setFormData(prev => ({ ...prev, current_frame: frameId }));
        try {
            const res = await updateProfile({ current_frame: frameId });
            setUser(res.user);
            setToast({ type: 'success', message: `Đã đổi sang khung "${AVATAR_FRAMES.find(f => f.id === frameId)?.name}"` });
        } catch {
            setToast({ type: 'error', message: 'Lỗi cập nhật khung avatar' });
        }
    };

    const openEditTab = (tabName = 'info') => {
        setFormData({
            fullname: user.fullname || '',
            avatar: user.avatar || '',
            banner_url: user.banner_url || '',
            is_public: user.is_public !== 0,
            current_frame: user.current_frame || 'default',
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
        });
        setSelectedFile(null);
        setSelectedBannerFile(null);
        setActiveTab(tabName);
        setShowEdit(true);
    };

    if (!user) return null;

    const levelInfo = calculateLevel(user.exp || 0);

    return (
        <div className="min-h-screen bg-transparent text-white font-sans pb-20 selection:bg-red-600 selection:text-white">
            <Helmet><title>Hồ sơ của tôi | PhimVietHay</title></Helmet>
            {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
            
            {/* Ảnh bìa Banner (Cover Header) */}
            <div className="relative min-h-[420px] md:min-h-[450px] flex flex-col justify-end group overflow-hidden pt-28 md:pt-32 pb-6 bg-slate-950">
                {user.banner_url ? (
                    <img 
                        src={user.banner_url} 
                        alt="Profile Banner" 
                        className="absolute inset-0 w-full h-full object-cover object-center scale-100 group-hover:scale-105 transition-transform duration-700 opacity-80"
                    />
                ) : (
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-indigo-950/60 to-purple-950/70" />
                )}
                {/* Lớp phủ chuyển màu mượt mà xuống nền web */}
                <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/60 to-transparent" />
                
                {/* Nút đổi ảnh bìa nhanh (hạ dưới thanh navbar cố định để không bị che) */}
                <button
                    onClick={() => openEditTab('banner')}
                    className="absolute top-20 sm:top-24 right-4 md:right-12 z-20 bg-black/60 hover:bg-black/80 backdrop-blur-md text-white font-bold text-xs py-2 px-3.5 rounded-full border border-white/20 transition flex items-center gap-2 shadow-lg cursor-pointer"
                    title="Đổi ảnh bìa"
                >
                    <FaCamera className="text-xs" /> <span className="hidden sm:inline">Đổi ảnh bìa</span>
                </button>

                {/* Thông tin hồ sơ hiển thị dưới chân banner */}
                <div className="relative w-full container mx-auto px-4 md:px-12 flex flex-col md:flex-row items-center md:items-end gap-5 md:gap-6 z-10">
                    <div className="relative group/avatar">
                        <UserAvatar 
                            user={user} 
                            frame={user.current_frame} 
                            className="w-28 h-28 md:w-36 md:h-36" 
                            fontSize="text-4xl" 
                        />
                        <button 
                            onClick={() => openEditTab('avatar')} 
                            className="absolute bottom-1 right-1 bg-[#222] text-white p-2.5 rounded-full shadow-lg border border-white/20 hover:bg-white hover:text-black transition transform hover:scale-110"
                            title="Đổi ảnh đại diện & khung"
                        >
                            <FaCamera className="text-sm" />
                        </button>
                    </div>

                    <div className="flex-1 text-center md:text-left mb-2">
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-2">
                            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight drop-shadow-2xl">
                                {user.fullname || user.username}
                            </h1>
                            {/* Huy hiệu Cấp độ (Level Badge) */}
                            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/30 border border-yellow-500/40 text-yellow-300 text-xs font-black shadow-lg">
                                <FaCrown className="text-yellow-400" />
                                <span>Cấp {levelInfo.level}</span>
                                <span className="text-[10px] opacity-80 hidden sm:inline">• {levelInfo.title}</span>
                            </div>
                            {/* Huy hiệu Riêng tư / Công khai */}
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${user.is_public ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40' : 'bg-gray-800 text-gray-400 border-white/10'}`}>
                                {user.is_public ? <><FaEye className="text-[10px]" /> Công khai</> : <><FaEyeSlash className="text-[10px]" /> Riêng tư</>}
                            </span>
                        </div>

                        {/* Thanh tiến trình EXP */}
                        <div className="max-w-md mx-auto md:mx-0 mb-3">
                            <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 mb-1">
                                <span>Tiến trình cấp {levelInfo.level}</span>
                                <span className="text-yellow-400/90">{levelInfo.exp} / {levelInfo.nextMilestone ? `${levelInfo.nextMilestone.exp} EXP` : 'Đỉnh cao'}</span>
                            </div>
                            <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden border border-white/10">
                                <div 
                                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                                    style={{ width: `${levelInfo.progressPercent}%` }}
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm font-medium text-gray-300">
                            <span className="drop-shadow-md">@{user.username}</span>
                            <span className="w-1 h-1 bg-gray-500 rounded-full"></span>
                            <span className="drop-shadow-md">{user.email}</span>
                            {(user.role === 'admin' || user.role === 'super_admin') && (
                                <span className="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider shadow-lg shadow-red-900/30">
                                    {getRoleLabel(user.role)}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap justify-center md:justify-end gap-2.5 mb-2">
                        <button
                            type="button"
                            onClick={() => navigate(`/nguoi-dung/${encodeURIComponent(user.username)}`)}
                            className="bg-white/5 hover:bg-white/15 backdrop-blur-md border border-white/15 text-gray-200 hover:text-white font-bold py-2.5 px-4 rounded-full shadow-lg transition flex items-center gap-2 text-sm cursor-pointer"
                            title="Xem trang hồ sơ công khai của bạn"
                        >
                            <FaEye className="text-xs" /> Trang công khai
                        </button>
                        <button 
                            onClick={() => openEditTab('info')} 
                            className="bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white font-bold py-2.5 px-6 rounded-full shadow-lg transition flex items-center gap-2"
                        >
                            <FaPen className="text-xs" /> Chỉnh sửa hồ sơ
                        </button>
                        <button 
                            onClick={() => { logout(); navigate('/login'); }} 
                            className="bg-red-600/20 hover:bg-red-600 border border-red-600/50 text-red-500 hover:text-white font-bold py-2.5 px-4 rounded-full backdrop-blur-md transition flex items-center gap-2 transform active:scale-95 group/logout"
                            title="Đăng xuất"
                        >
                            <FaSignOutAlt className="group-hover/logout:rotate-180 transition-transform duration-300" />
                        </button>
                    </div>
                </div>
            </div>

            <div className="h-6"></div>

            {/* Tủ Phim Của Tôi & Playlists */}
            <div className="container mx-auto px-4 md:px-12">
                <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between border-b border-white/10 pb-4 gap-3">
                    <div>
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            <FaHeart className="text-red-600" /> Tủ Phim & Bộ Sưu Tập
                        </h2>
                        <p className="text-xs text-gray-400 mt-0.5">Danh sách yêu thích và các bộ sưu tập phim bạn đã tạo.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/tu-phim')}
                        className="text-xs font-bold text-[var(--accent)] hover:underline self-start sm:self-auto flex items-center gap-1.5"
                    >
                        Quản lý chi tiết tủ phim →
                    </button>
                </div>

                {/* Tabs phân loại nhanh */}
                <div className="flex items-center gap-2 overflow-x-auto pb-4 custom-scrollbar mb-6 select-none">
                    <button
                        type="button"
                        onClick={() => setActivePlaylistTab('favorites')}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-full font-bold text-xs whitespace-nowrap transition border shrink-0 ${activePlaylistTab === 'favorites' ? 'bg-red-600 text-white border-red-500 shadow' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'}`}
                    >
                        <FaHeart className="text-[11px]" />
                        <span>Yêu thích ({favorites.length})</span>
                    </button>
                    {playlists.map((pl) => {
                        const isActive = activePlaylistTab === pl.id;
                        return (
                            <button
                                key={pl.id}
                                type="button"
                                onClick={() => setActivePlaylistTab(pl.id)}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-full font-bold text-xs whitespace-nowrap transition border shrink-0 ${isActive ? 'bg-white text-black border-white shadow' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'}`}
                            >
                                <span>{pl.icon || '🎬'} {pl.title}</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isActive ? 'bg-black/20 text-black' : 'bg-white/10 text-gray-400'}`}>
                                    {pl.movie_count || 0}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {(activePlaylistTab === 'favorites' ? loadingFavs : loadingPlaylistMovies) ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-red-600"></div>
                    </div>
                ) : (activePlaylistTab === 'favorites' ? favorites : playlistMovies).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 gap-y-8">
                        {(activePlaylistTab === 'favorites' ? favorites : playlistMovies).map((movie) => (
                            <div key={movie._id || movie.slug} className="relative group">
                                <MovieCard movie={movie} />
                                <button
                                    type="button"
                                    aria-label={`Gỡ ${movie.name} khỏi danh sách`}
                                    title="Gỡ khỏi danh sách này"
                                    onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleRemove(movie); }}
                                    className="absolute top-9 right-2 z-20 w-7 h-7 flex items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-black/50 ring-1 ring-white/30 hover:bg-red-500 hover:scale-110 active:scale-95 transition cursor-pointer"
                                >
                                    <FaTimes size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="py-20 text-center border-2 border-dashed border-white/10 rounded-2xl bg-white/5">
                        <FaHeart className="text-6xl mx-auto mb-4 text-gray-600 opacity-50"/>
                        <p className="text-xl font-bold text-gray-400">Danh sách này đang trống</p>
                        <button onClick={() => navigate('/')} className="mt-6 bg-red-600 px-8 py-3 rounded-full font-bold hover:bg-red-700 transition text-white shadow-lg">
                            Khám phá ngay
                        </button>
                    </div>
                )}
            </div>

            {/* Mục Thú Cưng AI Xem Phim */}
            <div className="container mx-auto px-4 md:px-12 mt-14">
                <div className="mb-6 flex items-end justify-between border-b border-white/10 pb-4">
                    <div>
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            🐾 Thú Cưng Xem Phim Cùng (AI)
                        </h2>
                        <p className="text-xs text-gray-400 mt-1">Bật/tắt, chọn loài thú cưng và đặt tên thuần Việt cho bạn đồng hành của riêng bạn.</p>
                    </div>
                    <span className="text-xs font-bold text-gray-500 hidden sm:inline">Lưu theo tài khoản</span>
                </div>
                <div className="max-w-4xl">
                    <CompanionSettingsSection
                        theme={theme}
                        setTheme={setTheme}
                        user={user}
                        onSave={(msg) => setToast({ type: 'success', message: msg })}
                        onError={(msg) => setToast({ type: 'error', message: msg })}
                    />
                </div>
            </div>

            {/* Mục Giao Diện & Preview */}
            <div className="container mx-auto px-4 md:px-12 mt-16">
                <div className="mb-8 flex items-end justify-between border-b border-white/10 pb-4">
                    <div>
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            <FaPalette className="text-red-600" /> Cá Nhân Hóa Giao Diện
                        </h2>
                        <p className="text-xs text-gray-400 mt-1">Tùy biến bảng màu, thanh tiến trình trình phát và kiểu hiển thị theo sở thích của bạn.</p>
                    </div>
                    <span className="text-xs font-bold text-gray-500 hidden sm:inline">Tự lưu theo tài khoản</span>
                </div>
                <div className="max-w-4xl">
                    <ThemeSettings 
                        theme={theme} 
                        setTheme={setTheme} 
                        resetTheme={resetTheme} 
                        presets={themePresets} 
                        onReset={() => setToast({ type: 'success', message: 'Đã đặt lại giao diện mặc định.' })} 
                        onSave={(msg) => setToast({ type: 'success', message: msg })}
                        onError={(msg) => setToast({ type: 'error', message: msg })}
                    />
                </div>
            </div>

            {/* Modal Cài đặt tài khoản & Hồ sơ */}
            {showEdit && (
                <div className="fixed inset-0 z-[20000] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/90 backdrop-blur-md animate-fade-in overscroll-contain">
                    <div className="bg-[#0a0f1d] w-full max-w-4xl h-[92dvh] sm:h-[85dvh] md:h-[700px] max-h-[92dvh] rounded-t-3xl sm:rounded-2xl border border-white/15 shadow-2xl overflow-hidden flex flex-col md:flex-row relative">
                        <button 
                            onClick={() => setShowEdit(false)} 
                            className="absolute top-3.5 right-3.5 text-gray-400 hover:text-white z-50 p-2 rounded-full bg-white/5 hover:bg-white/15 transition"
                        >
                            <FaTimes size={18}/>
                        </button>
                        
                        {/* Sidebar Tabs — cuộn ngang gọn trên mobile, dọc trên desktop */}
                        <div className="w-full md:w-64 bg-black/40 border-b md:border-b-0 md:border-r border-white/10 p-4 md:p-5 flex flex-col shrink-0">
                            <div className="mb-3 md:mb-6 pr-10 md:pr-0">
                                <h3 className="text-base md:text-lg font-black text-white tracking-wide">Cài đặt tài khoản</h3>
                                <p className="text-[11px] md:text-xs text-gray-400 mt-0.5">Quản lý hồ sơ & giao diện</p>
                            </div>
                            <div className="flex md:flex-col gap-1.5 overflow-x-auto scrollbar-hide md:overflow-visible pb-1 md:pb-0 flex-1">
                                {[
                                    { id: 'info', icon: FaIdCard, label: 'Thông tin chung' },
                                    { id: 'avatar', icon: FaImage, label: 'Ảnh & Khung avatar' },
                                    { id: 'banner', icon: FaCamera, label: 'Ảnh bìa Banner' },
                                    { id: 'password', icon: FaLock, label: 'Mật khẩu bảo mật' },
                                    { id: 'theme', icon: FaPalette, label: 'Giao diện & Preview' }
                                ].map(tab => (
                                    <button 
                                        key={tab.id} 
                                        onClick={() => setActiveTab(tab.id)} 
                                        className={`shrink-0 whitespace-nowrap md:w-full text-left px-3 md:px-3.5 py-2 md:py-3 rounded-xl font-bold text-xs md:text-sm transition flex items-center gap-2 md:gap-3 ${activeTab === tab.id ? 'bg-white text-black shadow-lg' : 'text-gray-300 bg-white/5 md:bg-transparent hover:bg-white/5 hover:text-white'}`}
                                    >
                                        <tab.icon className="text-sm md:text-base shrink-0" /> {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 min-h-0 bg-transparent relative flex flex-col overflow-hidden">
                            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar p-5 sm:p-6 md:p-8">
                                <form onSubmit={handleUpdate} id="profile-form">
                                    {/* Tab 1: Thông tin chung & Quyền riêng tư */}
                                    {activeTab === 'info' && (
                                        <div className="space-y-6 animate-fade-in">
                                            <div>
                                                <h2 className="text-2xl font-black text-white mb-1">Thông tin chung</h2>
                                                <p className="text-xs text-gray-400">Tên hiển thị và quyền riêng tư của hồ sơ</p>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Tên hiển thị</label>
                                                <input 
                                                    type="text" 
                                                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:border-red-600 outline-none transition font-medium" 
                                                    value={formData.fullname} 
                                                    onChange={(e) => setFormData({...formData, fullname: e.target.value})} 
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Email đăng ký</label>
                                                <input 
                                                    type="text" 
                                                    disabled 
                                                    className="w-full bg-black/40 border border-transparent rounded-xl py-3.5 px-4 text-gray-500 cursor-not-allowed font-medium" 
                                                    value={user.email} 
                                                />
                                            </div>

                                            {/* Công tắc Public / Private Profile */}
                                            <div className="pt-4 border-t border-white/10">
                                                <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/5 border border-white/10">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-bold text-sm text-white">Chế độ hồ sơ công khai</p>
                                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${formData.is_public ? 'bg-emerald-950 text-emerald-400' : 'bg-gray-800 text-gray-400'}`}>
                                                                {formData.is_public ? 'Công khai' : 'Riêng tư'}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-gray-400 mt-1">Cho phép mọi người xem danh sách phim yêu thích, cấp độ và ảnh bìa khi truy cập trang cá nhân của bạn.</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={formData.is_public}
                                                        onClick={() => setFormData(prev => ({ ...prev, is_public: !prev.is_public }))}
                                                        className={`relative shrink-0 w-12 h-6 rounded-full transition-colors ${formData.is_public ? 'bg-emerald-500' : 'bg-white/20'}`}
                                                    >
                                                        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${formData.is_public ? 'left-[26px]' : 'left-0.5'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Tab 2: Ảnh đại diện & Khung Avatar */}
                                    {activeTab === 'avatar' && (
                                        <div className="space-y-6 animate-fade-in">
                                            <div>
                                                <h2 className="text-2xl font-black text-white mb-1">Ảnh đại diện & Khung viền</h2>
                                                <p className="text-xs text-gray-400">Chọn ảnh đại diện và khung avatar mở khóa theo cấp độ xem phim</p>
                                            </div>
                                            
                                            {/* Preview avatar hiện tại */}
                                            <div className="flex items-center gap-6 p-4 rounded-xl bg-white/5 border border-white/10">
                                                <div className="w-24 h-24 rounded-full flex items-center justify-center">
                                                    <UserAvatar 
                                                        user={{ fullname: formData.fullname, avatar: formData.avatar, current_frame: formData.current_frame }} 
                                                        frame={formData.current_frame}
                                                        className="w-20 h-20" 
                                                    />
                                                </div>
                                                <div 
                                                    onClick={() => fileInputRef.current.click()} 
                                                    className="flex-1 border-2 border-dashed border-white/20 rounded-xl h-20 flex flex-col items-center justify-center cursor-pointer hover:border-red-500 hover:bg-red-500/5 transition group"
                                                >
                                                    <FaCloudUploadAlt className="text-2xl text-gray-400 group-hover:text-red-500 mb-1" />
                                                    <p className="text-xs text-gray-300 font-bold">Tải ảnh đại diện riêng (Max 5MB)</p>
                                                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                                                </div>
                                            </div>

                                            {/* Bộ sưu tập Khung Avatar mở khóa theo cấp */}
                                            <div>
                                                <div className="flex items-center justify-between mb-3">
                                                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Khung viền Avatar (Mở khóa theo Cấp độ):</p>
                                                    <span className="text-xs font-bold text-yellow-400">Bạn đang ở Cấp {levelInfo.level}</span>
                                                </div>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                                    {AVATAR_FRAMES.map((f) => {
                                                        const isUnlocked = levelInfo.level >= f.minLevel;
                                                        const isSelected = formData.current_frame === f.id;
                                                        return (
                                                            <div 
                                                                key={f.id}
                                                                onClick={() => {
                                                                    if (isUnlocked) handleSelectFrame(f.id);
                                                                }}
                                                                className={`p-3 rounded-xl border transition flex items-center gap-3 relative ${isUnlocked ? 'cursor-pointer hover:bg-white/10' : 'opacity-40 cursor-not-allowed bg-black/40'} ${isSelected ? 'border-yellow-400 bg-white/10 shadow-lg' : 'border-white/10 bg-white/5'}`}
                                                            >
                                                                <div className="w-10 h-10 flex items-center justify-center relative">
                                                                    <UserAvatar user={{ fullname: formData.fullname, avatar: formData.avatar, current_frame: f.id }} frame={f.id} className="w-8 h-8" />
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <p className="font-bold text-xs text-white truncate">{f.name}</p>
                                                                    <p className="text-[10px] text-gray-400">{isUnlocked ? f.desc : `Cần Cấp ${f.minLevel}`}</p>
                                                                </div>
                                                                {isSelected && <FaCheckCircle className="text-yellow-400 text-sm shrink-0" />}
                                                                {!isUnlocked && <FaLock className="text-gray-500 text-xs shrink-0" />}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Nhân vật mẫu */}
                                            <div>
                                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Ảnh nhân vật Anime / Siêu anh hùng mẫu:</p>
                                                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                                                    {PRESET_AVATARS.map((char, idx) => (
                                                        <div 
                                                            key={idx} 
                                                            onClick={() => { setFormData({...formData, avatar: char.url}); setSelectedFile(null); }} 
                                                            className={`relative aspect-square rounded-xl overflow-hidden cursor-pointer border-2 transition group ${formData.avatar === char.url ? 'border-red-600 scale-105 shadow-lg shadow-red-900/40' : 'border-transparent hover:border-white/30'}`}
                                                        >
                                                            <img src={char.url} alt={char.name} className="w-full h-full object-cover" />
                                                            {formData.avatar === char.url && <div className="absolute top-1 right-1 bg-red-600 rounded-full p-0.5"><FaCheckCircle size={10} /></div>}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Tab 3: Ảnh bìa Banner */}
                                    {activeTab === 'banner' && (
                                        <div className="space-y-6 animate-fade-in">
                                            <div>
                                                <h2 className="text-2xl font-black text-white mb-1">Ảnh bìa trang cá nhân</h2>
                                                <p className="text-xs text-gray-400">Tùy biến hình nền rạp phim phong cách của riêng bạn</p>
                                            </div>

                                            {/* Xem trước ảnh bìa */}
                                            <div className="relative aspect-[21/9] rounded-xl overflow-hidden border border-white/15 bg-black shadow-xl">
                                                {formData.banner_url ? (
                                                    <img src={formData.banner_url} alt="Banner Preview" className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full bg-gradient-to-r from-slate-900 to-indigo-950 flex items-center justify-center text-gray-500 text-xs font-bold">
                                                        Chưa có ảnh bìa
                                                    </div>
                                                )}
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-4">
                                                    <p className="text-xs font-bold text-white drop-shadow">Xem trước hiển thị ảnh bìa</p>
                                                </div>
                                            </div>

                                            {/* Nút upload banner */}
                                            <div 
                                                onClick={() => bannerInputRef.current.click()} 
                                                className="border-2 border-dashed border-white/20 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer hover:border-red-500 hover:bg-red-500/5 transition group"
                                            >
                                                <FaCloudUploadAlt className="text-3xl text-gray-400 group-hover:text-red-500 mb-1.5" />
                                                <p className="text-xs text-gray-200 font-bold">Tải ảnh bìa lên từ máy tính (Khuyên dùng tỉ lệ 16:9, dưới 5MB)</p>
                                                <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerUpload} />
                                            </div>

                                            {/* Danh sách ảnh bìa mẫu có sẵn */}
                                            <div>
                                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Hoặc chọn nhanh từ thư viện ảnh phim đẹp mắt:</p>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                                    {PRESET_BANNERS.map((b, idx) => (
                                                        <div 
                                                            key={idx}
                                                            onClick={() => { setFormData({...formData, banner_url: b.url}); setSelectedBannerFile(null); }}
                                                            className={`relative aspect-[16/9] rounded-xl overflow-hidden cursor-pointer border-2 transition group ${formData.banner_url === b.url ? 'border-red-600 scale-[1.02] shadow-lg' : 'border-white/10 hover:border-white/30'}`}
                                                        >
                                                            <img src={b.url} alt={b.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent flex items-end p-2">
                                                                <span className="text-[11px] font-bold text-white truncate drop-shadow">{b.name}</span>
                                                            </div>
                                                            {formData.banner_url === b.url && (
                                                                <div className="absolute top-1.5 right-1.5 bg-red-600 rounded-full p-1 text-white shadow">
                                                                    <FaCheckCircle size={11} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Tab 4: Mật khẩu */}
                                    {activeTab === 'password' && (
                                        <div className="space-y-6 animate-fade-in">
                                            <div>
                                                <h2 className="text-2xl font-black text-white mb-1">Bảo mật tài khoản</h2>
                                                <p className="text-xs text-gray-400">Đổi mật khẩu định kỳ để bảo vệ tài khoản của bạn</p>
                                            </div>
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Mật khẩu hiện tại</label>
                                                    <input 
                                                        type="password" 
                                                        placeholder="Nhập mật khẩu hiện tại..." 
                                                        className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:border-red-600 outline-none transition" 
                                                        value={formData.currentPassword} 
                                                        onChange={(e) => setFormData({...formData, currentPassword: e.target.value})} 
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Mật khẩu mới</label>
                                                    <input 
                                                        type="password" 
                                                        placeholder="Mật khẩu mới (tối thiểu 6 ký tự)" 
                                                        className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:border-red-600 outline-none transition" 
                                                        value={formData.newPassword} 
                                                        onChange={(e) => setFormData({...formData, newPassword: e.target.value})} 
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Xác nhận mật khẩu mới</label>
                                                    <input 
                                                        type="password" 
                                                        placeholder="Nhập lại mật khẩu mới" 
                                                        className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:border-red-600 outline-none transition" 
                                                        value={formData.confirmPassword} 
                                                        onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})} 
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Tab 5: Giao diện */}
                                    {activeTab === 'theme' && (
                                        <ThemeSettings 
                                            theme={theme} 
                                            setTheme={setTheme} 
                                            resetTheme={resetTheme} 
                                            presets={themePresets} 
                                            onReset={() => setToast({ type: 'success', message: 'Đã đặt lại giao diện mặc định.' })} 
                                            onSave={(msg) => setToast({ type: 'success', message: msg })}
                                            onError={(msg) => setToast({ type: 'error', message: msg })}
                                        />
                                    )}
                                </form>
                            </div>

                            {/* Footer nút Lưu */}
                            <div className="p-4 sm:p-5 border-t border-white/10 flex justify-end bg-black/30 backdrop-blur-md shrink-0">
                                {activeTab === 'theme' ? (
                                    <span className="text-xs font-bold text-gray-400 flex items-center gap-2">
                                        <FaCheckCircle className="text-green-400" /> Giao diện tự động áp dụng và lưu tức thì
                                    </span>
                                ) : (
                                    <button 
                                        onClick={handleUpdate} 
                                        disabled={isSaving} 
                                        className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-8 rounded-xl shadow-lg shadow-red-900/30 transition flex items-center gap-2 disabled:opacity-50 active:scale-95"
                                    >
                                        {isSaving ? (
                                            <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Đang lưu...</>
                                        ) : (
                                            <><FaSave /> Lưu Thay Đổi</>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Profile;
