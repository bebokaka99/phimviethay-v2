import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FaUser, FaLock, FaExclamationTriangle } from 'react-icons/fa';
import { login, getCurrentUser, getMe } from '../services/authService';
import AuthLayout, { PasswordInput } from '../components/auth/AuthLayout';

const SessionExpiredAlert = ({ onClose }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm animate-fade-in px-4">
        <div className="bg-[#141722] border border-red-500/30 p-6 rounded-2xl shadow-[0_0_50px_rgba(220,38,38,0.35)] max-w-sm w-full text-center">
            <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
                <FaExclamationTriangle size={30} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Phiên đăng nhập hết hạn</h3>
            <p className="text-gray-400 text-sm mb-6">Vui lòng đăng nhập lại để tiếp tục trải nghiệm.</p>
            <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold rounded-xl transition cursor-pointer"
            >
                Đã hiểu
            </button>
        </div>
    </div>
);

const Login = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const prefilledUsername = searchParams.get('username') || '';
    const [formData, setFormData] = useState({ email: prefilledUsername, password: '' });
    const [error, setError] = useState('');
    const [toast, setToast] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showExpiredModal, setShowExpiredModal] = useState(false);

    useEffect(() => {
        if (getCurrentUser()) navigate('/');
    }, [navigate]);

    useEffect(() => {
        const token = searchParams.get('token');
        const refreshToken = searchParams.get('refreshToken');
        const googleError = searchParams.get('error');
        const expired = searchParams.get('expired');
        const registered = searchParams.get('registered');

        if (expired === 'true') {
            setShowExpiredModal(true);
            window.history.replaceState({}, '', '/login');
        }

        if (registered === '1') {
            setToast({ type: 'success', message: 'Đăng ký thành công! Nhập mật khẩu để đăng nhập ngay.' });
            window.history.replaceState({}, '', prefilledUsername ? `/login?username=${encodeURIComponent(prefilledUsername)}` : '/login');
        }

        if (googleError) {
            setError('Đăng nhập Google thất bại hoặc bị hủy. Vui lòng thử lại.');
            window.history.replaceState({}, '', '/login');
        }

        const handleSuccess = async () => {
            if (token) {
                localStorage.setItem('token', token);
                if (refreshToken) localStorage.setItem('refreshToken', refreshToken);

                await getMe();
                window.location.href = '/';
            }
        };
        handleSuccess();
    }, [searchParams, navigate, prefilledUsername]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const cleanEmail = formData.email.trim();
        if (!cleanEmail || !formData.password) {
            setError('Vui lòng nhập đầy đủ tài khoản và mật khẩu.');
            return;
        }

        setLoading(true);
        try {
            await login({ email: cleanEmail, password: formData.password });
            navigate('/');
        } catch (err) {
            const raw = typeof err === 'string' ? err : (err.response?.data?.message || err.message || '');
            const msg = (raw === 'Tài khoản không tồn tại!' || raw === 'Mật khẩu không đúng!')
                ? 'Sai tài khoản hoặc mật khẩu, vui lòng kiểm tra lại.'
                : (raw || 'Đăng nhập thất bại');
            setError(msg);
            setToast({ type: 'error', message: msg });
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Helmet>
                <title>Đăng nhập | PhimVietHay</title>
                <meta name="description" content="Đăng nhập tài khoản PhimVietHay để lưu tủ phim, bình luận và xem chung cùng bạn bè." />
                <meta name="robots" content="noindex" />
            </Helmet>

            <AuthLayout
                mode="login"
                title="Chào mừng trở lại"
                subtitle="Đăng nhập để đồng bộ tủ phim và lịch sử xem của bạn."
                error={error}
                toast={toast}
                onCloseToast={() => setToast(null)}
                overlays={showExpiredModal && <SessionExpiredAlert onClose={() => setShowExpiredModal(false)} />}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="login-identifier" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                            Email hoặc Tên đăng nhập
                        </label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[var(--accent)] transition-colors">
                                <FaUser size={14} />
                            </div>
                            <input
                                id="login-identifier"
                                name="username"
                                type="text"
                                placeholder="VD: motphim99 hoặc email@domain.com"
                                required
                                autoComplete="username"
                                className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.06] text-white text-sm border border-white/10 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition-all outline-none placeholder-gray-500"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="login-password" className="block text-xs font-bold text-gray-300 mb-1.5 ml-1">
                            Mật khẩu
                        </label>
                        <PasswordInput
                            id="login-password"
                            name="password"
                            icon={FaLock}
                            placeholder="Nhập mật khẩu của bạn"
                            autoComplete="current-password"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white font-bold text-base hover:brightness-110 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-black/40 relative overflow-hidden group cursor-pointer mt-2"
                    >
                        <span className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out" />
                        <span className="relative z-10">{loading ? 'Đang đăng nhập...' : 'Đăng Nhập Ngay'}</span>
                    </button>
                </form>

                <div className="mt-6 pt-5 border-t border-white/10 text-gray-400 text-xs sm:text-sm text-center">
                    Bạn mới tham gia PhimVietHay?{' '}
                    <Link
                        to="/register"
                        className="text-white hover:text-[var(--accent)] hover:underline font-bold ml-1 transition-colors"
                    >
                        Đăng ký ngay
                    </Link>
                </div>
            </AuthLayout>
        </>
    );
};

export default Login;
