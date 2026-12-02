import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FaUser, FaLock, FaExclamationTriangle } from 'react-icons/fa';
import { login, getCurrentUser, getMe, exchangeGoogleCode } from '../services/authService';
import AuthLayout, { FloatingField, GoogleAuthButton } from '../components/auth/AuthLayout';

const REMEMBER_LOGIN_KEY = 'pvh_remember_login';
const oauthExchangePromises = new Map();

const getSavedIdentifier = () => {
    try {
        const raw = localStorage.getItem(REMEMBER_LOGIN_KEY);
        if (!raw) return '';
        const parsed = JSON.parse(raw);
        return typeof parsed?.identifier === 'string' ? parsed.identifier : '';
    } catch {
        return '';
    }
};

const SessionExpiredAlert = ({ onClose }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm animate-fade-in px-4">
        <div className="bg-[#141722] border border-red-500/30 p-6 rounded-2xl shadow-[0_0_50px_rgba(220,38,38,0.35)] max-w-sm w-full text-center">
            <div className="w-16 h-16 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
                <FaExclamationTriangle size={30} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Phiên đăng nhập hết hạn</h3>
            <p className="text-gray-400 text-sm mb-6">Vui lòng đăng nhập lại để tiếp tục.</p>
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
    const prefilledUsername = searchParams.get('username') || getSavedIdentifier();
    const [formData, setFormData] = useState({ email: prefilledUsername, password: '' });
    const [rememberMe, setRememberMe] = useState(true);
    const [error, setError] = useState('');
    const [toast, setToast] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showExpiredModal, setShowExpiredModal] = useState(false);

    useEffect(() => {
        if (getCurrentUser()) navigate('/');
    }, [navigate]);

    useEffect(() => {
        const oauthCode = searchParams.get('code');
        const googleError = searchParams.get('error');
        const banUntil = searchParams.get('until');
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
            const errMsg = googleError === 'banned'
                ? `Tài khoản của bạn đang bị khóa${banUntil ? ` đến: ${banUntil}` : '.'}`
                : 'Đăng nhập Google thất bại hoặc bị hủy. Vui lòng thử lại.';
            setError(errMsg);
            setToast({ type: 'error', message: errMsg });
            window.history.replaceState({}, '', '/login');
        }

        if (!oauthCode) return;

        let cancelled = false;
        const handleOAuthSuccess = async () => {
            try {
                if (!oauthExchangePromises.has(oauthCode)) {
                    oauthExchangePromises.set(oauthCode, exchangeGoogleCode(oauthCode));
                }
                const data = await oauthExchangePromises.get(oauthCode);
                if (cancelled) return;

                if (!data?.token) {
                    throw new Error('Missing access token');
                }
                localStorage.setItem('token', data.token);
                if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);

                const me = await getMe();
                if (!me) {
                    throw new Error('Failed to load profile');
                }
                window.dispatchEvent(new Event('phimviethay:auth-changed'));
                window.location.href = '/';
            } catch {
                if (cancelled) return;
                localStorage.removeItem('token');
                localStorage.removeItem('refreshToken');
                setError('Không thể xác thực phiên đăng nhập Google hoặc mã đã hết hạn. Vui lòng thử lại.');
                window.history.replaceState({}, '', '/login');
            }
        };
        handleOAuthSuccess();
        return () => { cancelled = true; };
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
            await login({ email: cleanEmail, password: formData.password, rememberMe });
            try {
                if (rememberMe) {
                    localStorage.setItem(REMEMBER_LOGIN_KEY, JSON.stringify({ identifier: cleanEmail }));
                } else {
                    localStorage.removeItem(REMEMBER_LOGIN_KEY);
                }
            } catch { /* bỏ qua nếu storage bị chặn */ }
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
                <meta name="description" content="Đăng nhập tài khoản PhimVietHay." />
                <meta name="robots" content="noindex" />
            </Helmet>

            <AuthLayout
                mode="login"
                title="Chào mừng trở lại"
                subtitle="Đăng nhập để tiếp tục"
                error={error}
                toast={toast}
                onCloseToast={() => setToast(null)}
                overlays={showExpiredModal && <SessionExpiredAlert onClose={() => setShowExpiredModal(false)} />}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <FloatingField
                        id="login-identifier"
                        name="username"
                        type="text"
                        label="Email hoặc Tên đăng nhập"
                        icon={FaUser}
                        autoComplete="username"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />

                    <FloatingField
                        id="login-password"
                        name="password"
                        type="password"
                        label="Mật khẩu"
                        icon={FaLock}
                        autoComplete="current-password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />

                    <div className="flex items-center justify-between pt-0.5 px-1">
                        <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-gray-300 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="w-4 h-4 rounded border-white/20 bg-white/10 accent-[var(--accent)] cursor-pointer"
                            />
                            <span>Ghi nhớ mật khẩu &amp; đăng nhập</span>
                        </label>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white font-bold text-base hover:brightness-110 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-black/35 relative overflow-hidden group cursor-pointer mt-1"
                    >
                        <span className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out" />
                        <span className="relative z-10">{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
                    </button>
                </form>

                <GoogleAuthButton label="Đăng nhập bằng Google" />

                <div className="mt-6 pt-5 border-t border-white/10 text-gray-400 text-xs sm:text-sm text-center">
                    Chưa có tài khoản?{' '}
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
