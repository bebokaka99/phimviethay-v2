import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FaArrowLeft, FaCheckCircle, FaExclamationCircle, FaTimes,
    FaEye, FaEyeSlash, FaBookmark, FaHistory, FaTrophy, FaUsers
} from 'react-icons/fa';
import Logo from '../common/Logo';

const MEMBER_PERKS = [
    {
        icon: FaBookmark,
        title: 'Tủ phim & Playlist công khai',
        desc: 'Lưu phim yêu thích, tạo bộ sưu tập theo chủ đề và chia sẻ lên hồ sơ cá nhân.',
        color: 'text-amber-400',
        bg: 'bg-amber-500/10 border-amber-500/20',
    },
    {
        icon: FaHistory,
        title: 'Nhớ tập & Tiếp tục xem',
        desc: 'Tự động lưu mốc tập đang xem dở để quay lại xem tiếp chỉ với một chạm.',
        color: 'text-sky-400',
        bg: 'bg-sky-500/10 border-sky-500/20',
    },
    {
        icon: FaTrophy,
        title: 'Diễn đàn Mọt Phim & Khung Avatar',
        desc: 'Viết đánh giá, tích lũy EXP tăng cấp và mở khóa khung đại diện nổi bật.',
        color: 'text-emerald-400',
        bg: 'bg-emerald-500/10 border-emerald-500/20',
    },
    {
        icon: FaUsers,
        title: 'Rạp Phim Watch Party',
        desc: 'Tạo phòng xem chung đồng bộ thời gian thực và trò chuyện cùng bạn bè.',
        color: 'text-rose-400',
        bg: 'bg-rose-500/10 border-rose-500/20',
    },
];

export const AuthToast = ({ type, message, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 3200);
        return () => clearTimeout(timer);
    }, [onClose]);

    const isSuccess = type === 'success';
    return (
        <div
            role="status"
            className={`fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-[200] flex items-center gap-3.5 px-4 py-3.5 rounded-xl border-l-4 backdrop-blur-md animate-fade-in-down transition-all shadow-2xl ${
                isSuccess
                    ? 'bg-emerald-950/95 text-white border-emerald-500 shadow-emerald-950/40'
                    : 'bg-red-950/95 text-white border-red-500 shadow-red-950/40'
            }`}
        >
            <div className={`p-1.5 rounded-full shrink-0 ${isSuccess ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                {isSuccess ? (
                    <FaCheckCircle className="text-lg text-emerald-400" />
                ) : (
                    <FaExclamationCircle className="text-lg text-red-400" />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <h4 className={`font-bold text-xs uppercase tracking-wider ${isSuccess ? 'text-emerald-400' : 'text-red-400'}`}>
                    {isSuccess ? 'Thành công' : 'Thông báo'}
                </h4>
                <p className="text-xs opacity-95 mt-0.5 text-gray-100 leading-snug">{message}</p>
            </div>
            <button
                type="button"
                onClick={onClose}
                aria-label="Đóng thông báo"
                className="text-white/50 hover:text-white transition p-1 cursor-pointer shrink-0"
            >
                <FaTimes size={13} />
            </button>
        </div>
    );
};

export const PasswordInput = ({
    value,
    onChange,
    placeholder = 'Mật khẩu',
    autoComplete = 'current-password',
    required = true,
    minLength,
    icon: IconComponent,
    name,
    id,
}) => {
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative group">
            {IconComponent && (
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[var(--accent)] transition-colors">
                    <IconComponent size={14} />
                </div>
            )}
            <input
                id={id}
                name={name}
                type={visible ? 'text' : 'password'}
                placeholder={placeholder}
                required={required}
                minLength={minLength}
                autoComplete={autoComplete}
                value={value}
                onChange={onChange}
                className={`w-full ${IconComponent ? 'pl-11' : 'pl-4'} pr-12 py-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-white text-sm border border-white/10 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition-all outline-none placeholder-gray-500`}
            />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute inset-y-0 right-0 pr-3.5 pl-2 flex items-center text-gray-400 hover:text-white transition cursor-pointer"
            >
                {visible ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
            </button>
        </div>
    );
};

const AuthLayout = ({
    mode = 'login',
    title,
    subtitle,
    error = '',
    toast = null,
    onCloseToast,
    overlays = null,
    children,
}) => {
    const isLogin = mode === 'login';

    return (
        <div className="min-h-screen bg-[#07090f] text-white relative overflow-hidden font-sans flex items-center justify-center px-4 py-6 sm:px-6 lg:px-10">
            {/* Nền điện ảnh tự thân (không phụ thuộc ảnh ngoài, đồng bộ --accent) */}
            <div
                className="pointer-events-none fixed inset-0"
                style={{
                    background:
                        'radial-gradient(circle at 15% 20%, color-mix(in srgb, var(--accent, #e50914) 24%, transparent), transparent 48%), radial-gradient(circle at 85% 80%, rgba(245, 158, 11, 0.12), transparent 45%), linear-gradient(160deg, #0b0e17 0%, #05060a 55%, #12080c 100%)',
                }}
            />
            <div
                className="pointer-events-none fixed inset-0 opacity-[0.06]"
                style={{
                    backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                }}
            />

            {overlays}
            {toast && <AuthToast type={toast.type} message={toast.message} onClose={onCloseToast} />}

            <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* CỘT TRÁI (PC/Laptop): Brand & Quyền lợi thành viên */}
                <div className="hidden lg:flex lg:col-span-6 flex-col justify-between space-y-8 pr-4">
                    <div>
                        <div className="flex items-center justify-between mb-8">
                            <Link to="/" className="inline-flex items-center" title="Về trang chủ PhimVietHay">
                                <Logo />
                            </Link>
                            <Link
                                to="/"
                                className="inline-flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-white px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 transition"
                            >
                                <FaArrowLeft size={10} /> Trang chủ
                            </Link>
                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)] text-[11px] font-black uppercase tracking-widest mb-4">
                            Rạp Phim HD Vietsub Miễn Phí
                        </div>

                        <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-tight text-white mb-3">
                            Trải nghiệm điện ảnh{' '}
                            <span className="text-[var(--accent)]">liền mạch &amp; cá nhân hóa</span>
                        </h1>
                        <p className="text-sm text-gray-400 leading-relaxed max-w-md">
                            Tham gia cộng đồng PhimVietHay để lưu trọn bộ phim yêu thích, theo dõi lịch sử xem và cùng bàn luận phim mỗi ngày.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {MEMBER_PERKS.map((perk) => (
                            <div
                                key={perk.title}
                                className="p-4 rounded-2xl bg-black/45 border border-white/10 backdrop-blur-md hover:border-white/20 transition"
                            >
                                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3 ${perk.bg}`}>
                                    <perk.icon className={`text-sm ${perk.color}`} />
                                </div>
                                <h3 className="text-xs font-bold text-white mb-1">{perk.title}</h3>
                                <p className="text-[11px] text-gray-400 leading-relaxed">{perk.desc}</p>
                            </div>
                        ))}
                    </div>

                    <p className="text-xs text-gray-500">
                        Miễn phí hoàn toàn • Hỗ trợ xem tốt trên máy tính &amp; điện thoại
                    </p>
                </div>

                {/* CỘT PHẢI: Card Form Đăng Nhập / Đăng Ký */}
                <div className="lg:col-span-6 w-full max-w-md mx-auto">
                    <div className="bg-black/65 backdrop-blur-xl rounded-3xl border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.75)] p-6 sm:p-8 animate-fade-in-up">
                        {/* Header trên mobile & nút quay lại */}
                        <div className="flex items-center justify-between mb-6 lg:hidden">
                            <Link
                                to="/"
                                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-gray-300 hover:text-white transition"
                                aria-label="Quay về trang chủ"
                                title="Quay về trang chủ"
                            >
                                <FaArrowLeft size={13} />
                            </Link>
                            <Link to="/" title="PhimVietHay">
                                <Logo />
                            </Link>
                            <div className="w-9" aria-hidden="true" />
                        </div>

                        {/* Tab chuyển nhanh Đăng nhập / Đăng ký */}
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/[0.04] border border-white/10 mb-6">
                            <Link
                                to="/login"
                                className={`py-2.5 rounded-xl text-xs font-bold text-center transition ${
                                    isLogin
                                        ? 'bg-[var(--accent)] text-white shadow-lg'
                                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                                }`}
                            >
                                Đăng nhập
                            </Link>
                            <Link
                                to="/register"
                                className={`py-2.5 rounded-xl text-xs font-bold text-center transition ${
                                    !isLogin
                                        ? 'bg-[var(--accent)] text-white shadow-lg'
                                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                                }`}
                            >
                                Đăng ký
                            </Link>
                        </div>

                        <div className="mb-6 text-center lg:text-left">
                            <h2 className="text-2xl font-black text-white tracking-tight">{title}</h2>
                            {subtitle && <p className="text-xs sm:text-sm text-gray-400 mt-1">{subtitle}</p>}
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="mb-5 p-3.5 rounded-xl bg-red-600/15 border border-red-500/35 text-red-300 text-xs sm:text-sm flex items-start gap-2.5 animate-shake"
                            >
                                <FaExclamationCircle className="text-red-400 shrink-0 mt-0.5" size={15} />
                                <span className="leading-snug">{error}</span>
                            </div>
                        )}

                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AuthLayout;
