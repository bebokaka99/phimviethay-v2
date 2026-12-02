import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FaHome, FaCheckCircle, FaExclamationCircle, FaTimes,
    FaEye, FaEyeSlash, FaBookmark, FaHistory, FaUsers
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import Logo from '../common/Logo';

const SHORT_HIGHLIGHTS = [
    { icon: FaBookmark, text: 'Lưu tủ phim & tạo playlist riêng', color: 'text-amber-400' },
    { icon: FaHistory, text: 'Nhớ tập đang xem dở giữa các lần truy cập', color: 'text-sky-400' },
    { icon: FaUsers, text: 'Bình luận diễn đàn & xem chung cùng bạn bè', color: 'text-rose-400' },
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

// Ô nhập liệu nhãn nổi (Floating Label): khi bấm vào hoặc đã có chữ, nhãn tự trượt lên trên gọn gàng
export const FloatingField = ({
    id,
    name,
    label,
    type = 'text',
    value,
    onChange,
    icon: IconComponent,
    autoComplete,
    required = true,
    minLength,
    invalid = false,
}) => {
    const [focused, setFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';
    const isFloated = focused || Boolean(value && String(value).length > 0);
    const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

    return (
        <div
            className={`relative rounded-xl border transition-all duration-200 bg-white/[0.04] hover:bg-white/[0.06] ${
                invalid
                    ? 'border-red-500/75 ring-2 ring-red-500/20'
                    : focused
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25 bg-white/[0.06]'
                        : 'border-white/15'
            }`}
        >
            {IconComponent && (
                <div
                    className={`absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors ${
                        invalid
                            ? 'text-red-400'
                            : focused
                                ? 'text-[var(--accent)]'
                                : 'text-gray-400'
                    }`}
                >
                    <IconComponent size={14} />
                </div>
            )}

            <label
                htmlFor={id}
                className={`pointer-events-none absolute left-11 transition-all duration-200 select-none ${
                    isFloated
                        ? `top-2 text-[11px] font-semibold leading-none ${
                            invalid ? 'text-red-400' : focused ? 'text-[var(--accent)]' : 'text-gray-400'
                        }`
                        : 'top-1/2 -translate-y-1/2 text-sm text-gray-400'
                }`}
            >
                {label}
            </label>

            <input
                id={id}
                name={name}
                type={inputType}
                placeholder=" "
                required={required}
                minLength={minLength}
                autoComplete={autoComplete}
                value={value}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onChange={onChange}
                className={`w-full h-14 bg-transparent text-white text-sm outline-none pt-5 pb-1.5 ${
                    IconComponent ? 'pl-11' : 'pl-4'
                } ${isPassword ? 'pr-12' : 'pr-4'}`}
            />

            {isPassword && (
                <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute inset-y-0 right-0 pr-3.5 pl-2 flex items-center text-gray-400 hover:text-white transition cursor-pointer"
                >
                    {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                </button>
            )}
        </div>
    );
};

export const GoogleAuthButton = ({ label = 'Tiếp tục với Google' }) => {
    const handleGoogleAuth = () => {
        const rawBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
        const apiBase = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;
        window.location.assign(`${apiBase}/auth/google`);
    };

    return (
        <div className="mt-5">
            <div className="relative flex items-center gap-3 mb-4">
                <div className="h-px bg-white/10 flex-1" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Hoặc</span>
                <div className="h-px bg-white/10 flex-1" />
            </div>

            <button
                type="button"
                onClick={handleGoogleAuth}
                className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-gray-100 active:scale-[0.98] text-gray-900 font-bold text-sm transition flex items-center justify-center gap-3 shadow-lg cursor-pointer"
            >
                <FcGoogle size={20} className="shrink-0" />
                <span>{label}</span>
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
        <div className="min-h-screen bg-transparent text-white relative font-sans flex flex-col px-4 py-5 sm:px-8 lg:px-12">
            {overlays}
            {toast && <AuthToast type={toast.type} message={toast.message} onClose={onCloseToast} />}

            {/* Thanh trên cùng: Logo chuẩn bên trái, nút Trang chủ bên góc phải */}
            <header className="w-full max-w-7xl mx-auto flex items-center justify-between gap-4 py-1">
                <Link to="/" className="inline-flex items-center" title="PhimVietHay">
                    <Logo />
                </Link>
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 text-xs font-bold text-gray-200 hover:text-white px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 backdrop-blur-md transition"
                >
                    <FaHome size={12} />
                    <span>Trang chủ</span>
                </Link>
            </header>

            {/* Khung nội dung 2 cột trải rộng cân đối */}
            <main className="flex-1 w-full max-w-7xl mx-auto flex items-center py-6 lg:py-10">
                <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 xl:gap-20 items-center">
                    {/* CỘT TRÁI (PC/Laptop): Ngắn gọn, tự nhiên */}
                    <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6 pr-2">
                        <div>
                            <h1 className="text-3xl xl:text-4xl font-black tracking-tight text-white leading-snug">
                                Xem phim cùng{' '}
                                <span className="text-[var(--accent)]">PhimVietHay</span>
                            </h1>
                            <p className="text-sm xl:text-base text-gray-300 mt-3 leading-relaxed max-w-md">
                                Xem phim HD Vietsub miễn phí, lưu danh sách yêu thích và chia sẻ cảm nghĩ cùng cộng đồng.
                            </p>
                        </div>

                        <ul className="space-y-3.5 max-w-md pt-2">
                            {SHORT_HIGHLIGHTS.map((item) => (
                                <li key={item.text} className="flex items-center gap-3 text-sm text-gray-300">
                                    <span className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0">
                                        <item.icon className={`text-sm ${item.color}`} />
                                    </span>
                                    <span>{item.text}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* CỘT PHẢI: Khung form kính đồng bộ giao diện toàn trang */}
                    <div className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
                        <div className="bg-white/[0.04] backdrop-blur-xl rounded-3xl border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.45)] p-6 sm:p-8 animate-fade-in-up">
                            {/* Tab chuyển nhanh Đăng nhập / Đăng ký */}
                            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/25 border border-white/10 mb-6">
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

                            <div className="mb-6 text-center">
                                <h2 className="text-2xl font-black text-white tracking-tight">{title}</h2>
                                {subtitle && <p className="text-xs sm:text-sm text-gray-300/80 mt-1.5">{subtitle}</p>}
                            </div>

                            {error && (
                                <div
                                    role="alert"
                                    className="mb-5 p-3.5 rounded-xl bg-red-600/15 border border-red-500/35 text-red-200 text-xs sm:text-sm flex items-start gap-2.5 animate-shake"
                                >
                                    <FaExclamationCircle className="text-red-400 shrink-0 mt-0.5" size={15} />
                                    <span className="leading-snug">{error}</span>
                                </div>
                            )}

                            {children}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AuthLayout;
