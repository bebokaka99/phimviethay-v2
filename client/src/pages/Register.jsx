import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FaUser, FaEnvelope, FaLock, FaIdCard, FaCheckCircle } from 'react-icons/fa';
import { register, getCurrentUser } from '../services/authService';
import AuthLayout, { PasswordInput } from '../components/auth/AuthLayout';

function getPasswordStrength(password = '') {
    if (!password) return { score: 0, label: '', color: 'bg-white/10', textColor: 'text-gray-400' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 9) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/\d/.test(password) || /[^a-zA-Z0-9]/.test(password)) score += 1;

    if (password.length < 6 || score <= 1) {
        return { score: 1, label: 'Yếu (tối thiểu 6 ký tự)', color: 'bg-red-500', textColor: 'text-red-400' };
    }
    if (score === 2) {
        return { score: 2, label: 'Trung bình', color: 'bg-amber-500', textColor: 'text-amber-400' };
    }
    if (score === 3) {
        return { score: 3, label: 'Khá tốt', color: 'bg-sky-500', textColor: 'text-sky-400' };
    }
    return { score: 4, label: 'Mạnh', color: 'bg-emerald-500', textColor: 'text-emerald-400' };
}

const Register = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        fullname: '',
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [error, setError] = useState('');
    const [toast, setToast] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (getCurrentUser()) navigate('/');
    }, [navigate]);

    const usernameInvalid = Boolean(formData.username) && !/^[a-zA-Z0-9_]+$/.test(formData.username);
    const strength = useMemo(() => getPasswordStrength(formData.password), [formData.password]);
    const hasConfirm = Boolean(formData.confirmPassword);
    const passwordMatches = hasConfirm && formData.password === formData.confirmPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setToast(null);

        const cleanFullname = formData.fullname.trim();
        const cleanUsername = formData.username.trim();
        const cleanEmail = formData.email.trim();

        if (!cleanUsername || !/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
            const msg = 'Tên đăng nhập chỉ được gồm chữ cái không dấu, số và dấu gạch dưới (_).';
            setError(msg);
            setToast({ type: 'error', message: msg });
            return;
        }

        if (formData.password.length < 6) {
            const msg = 'Mật khẩu phải có ít nhất 6 ký tự.';
            setError(msg);
            setToast({ type: 'error', message: msg });
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            const msg = 'Mật khẩu nhập lại không khớp!';
            setError(msg);
            setToast({ type: 'error', message: msg });
            return;
        }

        setLoading(true);
        try {
            await register({
                fullname: cleanFullname || cleanUsername,
                username: cleanUsername,
                email: cleanEmail,
                password: formData.password,
            });
            setToast({ type: 'success', message: 'Đăng ký thành công! Đang chuyển sang đăng nhập...' });
            setTimeout(() => {
                navigate(`/login?username=${encodeURIComponent(cleanUsername)}&registered=1`);
            }, 900);
        } catch (err) {
            const msg = typeof err === 'string'
                ? err
                : (err?.response?.data?.message || err?.message || 'Đăng ký thất bại');
            setError(msg);
            setToast({ type: 'error', message: msg });
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Helmet>
                <title>Đăng ký thành viên | PhimVietHay</title>
                <meta name="description" content="Tạo tài khoản PhimVietHay miễn phí để lưu phim, tạo playlist và tham gia diễn đàn." />
                <meta name="robots" content="noindex" />
            </Helmet>

            <AuthLayout
                mode="register"
                title="Tạo tài khoản mới"
                subtitle="Miễn phí trọn đời • Mở khóa đầy đủ tính năng thành viên."
                error={error}
                toast={toast}
                onCloseToast={() => setToast(null)}
            >
                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label htmlFor="reg-fullname" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                                Tên hiển thị
                            </label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[var(--accent)] transition-colors">
                                    <FaIdCard size={14} />
                                </div>
                                <input
                                    id="reg-fullname"
                                    name="name"
                                    type="text"
                                    placeholder="VD: Nguyễn Văn A"
                                    required
                                    autoComplete="name"
                                    className="w-full pl-11 pr-3 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-white text-sm border border-white/10 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition-all outline-none placeholder-gray-500"
                                    value={formData.fullname}
                                    onChange={(e) => setFormData({ ...formData, fullname: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="reg-username" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                                Tên đăng nhập
                            </label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[var(--accent)] transition-colors">
                                    <FaUser size={13} />
                                </div>
                                <input
                                    id="reg-username"
                                    name="username"
                                    type="text"
                                    placeholder="motphim_99"
                                    required
                                    autoComplete="username"
                                    className={`w-full pl-11 pr-3 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-white text-sm border transition-all outline-none placeholder-gray-500 ${
                                        usernameInvalid
                                            ? 'border-red-500/70 focus:border-red-500 focus:ring-2 focus:ring-red-500/25'
                                            : 'border-white/10 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25'
                                    }`}
                                    value={formData.username}
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                />
                            </div>
                            {usernameInvalid ? (
                                <p className="text-[11px] text-red-400 mt-1 ml-1">Chỉ dùng chữ không dấu, số và dấu _</p>
                            ) : (
                                <p className="text-[11px] text-gray-500 mt-1 ml-1">Viết liền không dấu (VD: an_nguyen)</p>
                            )}
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-email" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                            Địa chỉ Email
                        </label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[var(--accent)] transition-colors">
                                <FaEnvelope size={14} />
                            </div>
                            <input
                                id="reg-email"
                                name="email"
                                type="email"
                                placeholder="email@domain.com"
                                required
                                autoComplete="email"
                                className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-white text-sm border border-white/10 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition-all outline-none placeholder-gray-500"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-password" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                            Mật khẩu
                        </label>
                        <PasswordInput
                            id="reg-password"
                            name="new-password"
                            icon={FaLock}
                            placeholder="Tối thiểu 6 ký tự"
                            minLength={6}
                            autoComplete="new-password"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                        {formData.password && (
                            <div className="mt-2 px-1">
                                <div className="grid grid-cols-4 gap-1.5 mb-1">
                                    {[1, 2, 3, 4].map((level) => (
                                        <div
                                            key={level}
                                            className={`h-1 rounded-full transition-colors ${
                                                strength.score >= level ? strength.color : 'bg-white/10'
                                            }`}
                                        />
                                    ))}
                                </div>
                                <p className={`text-[11px] font-semibold ${strength.textColor}`}>{strength.label}</p>
                            </div>
                        )}
                    </div>

                    <div>
                        <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                            Nhập lại mật khẩu
                        </label>
                        <PasswordInput
                            id="reg-confirm-password"
                            name="confirm-password"
                            icon={FaCheckCircle}
                            placeholder="Nhập lại mật khẩu giống ở trên"
                            autoComplete="new-password"
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                        />
                        {hasConfirm && (
                            <p className={`text-[11px] font-semibold mt-1 ml-1 ${passwordMatches ? 'text-emerald-400' : 'text-red-400'}`}>
                                {passwordMatches ? '✓ Mật khẩu khớp' : 'Mật khẩu nhập lại chưa khớp'}
                            </p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white font-bold text-base hover:brightness-110 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-black/40 relative overflow-hidden group cursor-pointer mt-2"
                    >
                        <span className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out" />
                        <span className="relative z-10">{loading ? 'Đang tạo tài khoản...' : 'Đăng Ký Ngay'}</span>
                    </button>
                </form>

                <div className="mt-6 pt-5 border-t border-white/10 text-gray-400 text-xs sm:text-sm text-center">
                    Đã có tài khoản?{' '}
                    <Link
                        to="/login"
                        className="text-white hover:text-[var(--accent)] hover:underline font-bold ml-1 transition-colors"
                    >
                        Đăng nhập ngay
                    </Link>
                </div>
            </AuthLayout>
        </>
    );
};

export default Register;
