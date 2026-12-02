import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FaUser, FaEnvelope, FaLock, FaIdCard, FaCheckCircle, FaCheck } from 'react-icons/fa';
import { register, getCurrentUser } from '../services/authService';
import AuthLayout, { FloatingField, GoogleAuthButton } from '../components/auth/AuthLayout';

function checkPasswordRules(password = '') {
    return {
        minLen: password.length >= 6,
        hasLower: /[a-z]/.test(password),
        hasUpper: /[A-Z]/.test(password),
        hasNumber: /\d/.test(password),
        hasSpecial: /[^a-zA-Z0-9]/.test(password),
    };
}

const PASSWORD_RULE_LIST = [
    { key: 'minLen', label: 'Từ 6 ký tự' },
    { key: 'hasLower', label: 'Chữ thường' },
    { key: 'hasUpper', label: 'Chữ hoa' },
    { key: 'hasNumber', label: 'Chữ số' },
    { key: 'hasSpecial', label: 'Ký tự đặc biệt' },
];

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
    const passRules = useMemo(() => checkPasswordRules(formData.password), [formData.password]);
    const isPasswordValid = Object.values(passRules).every(Boolean);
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

        if (!isPasswordValid) {
            const msg = 'Mật khẩu phải từ 6 ký tự và gồm đủ chữ thường, chữ hoa, số và ký tự đặc biệt.';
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
                <title>Đăng ký | PhimVietHay</title>
                <meta name="description" content="Tạo tài khoản PhimVietHay." />
                <meta name="robots" content="noindex" />
            </Helmet>

            <AuthLayout
                mode="register"
                title="Tạo tài khoản mới"
                subtitle="Điền thông tin bên dưới để đăng ký"
                error={error}
                toast={toast}
                onCloseToast={() => setToast(null)}
            >
                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                        <FloatingField
                            id="reg-fullname"
                            name="name"
                            type="text"
                            label="Tên hiển thị"
                            icon={FaIdCard}
                            autoComplete="name"
                            value={formData.fullname}
                            onChange={(e) => setFormData({ ...formData, fullname: e.target.value })}
                        />
                    </div>

                    <div>
                        <FloatingField
                            id="reg-username"
                            name="username"
                            type="text"
                            label="Tên đăng nhập"
                            icon={FaUser}
                            autoComplete="username"
                            invalid={usernameInvalid}
                            value={formData.username}
                            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        />
                        {usernameInvalid && (
                            <p className="text-[11px] text-red-400 mt-1 ml-1">
                                Chỉ gồm chữ không dấu, số và dấu gạch dưới (_)
                            </p>
                        )}
                    </div>

                    <div>
                        <FloatingField
                            id="reg-email"
                            name="email"
                            type="email"
                            label="Địa chỉ Email"
                            icon={FaEnvelope}
                            autoComplete="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                    </div>

                    <div>
                        <FloatingField
                            id="reg-password"
                            name="new-password"
                            type="password"
                            label="Mật khẩu"
                            icon={FaLock}
                            minLength={6}
                            autoComplete="new-password"
                            invalid={Boolean(formData.password) && !isPasswordValid}
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                        {formData.password && (
                            <div className="mt-2 flex flex-wrap gap-1.5 px-0.5">
                                {PASSWORD_RULE_LIST.map((rule) => {
                                    const ok = passRules[rule.key];
                                    return (
                                        <span
                                            key={rule.key}
                                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border transition ${
                                                ok
                                                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                                    : 'bg-white/5 border-white/10 text-gray-400'
                                            }`}
                                        >
                                            {ok && <FaCheck size={8} />}
                                            {rule.label}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div>
                        <FloatingField
                            id="reg-confirm-password"
                            name="confirm-password"
                            type="password"
                            label="Nhập lại mật khẩu"
                            icon={FaCheckCircle}
                            autoComplete="new-password"
                            invalid={hasConfirm && !passwordMatches}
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
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white font-bold text-base hover:brightness-110 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-black/35 relative overflow-hidden group cursor-pointer mt-2"
                    >
                        <span className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out" />
                        <span className="relative z-10">{loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}</span>
                    </button>
                </form>

                <GoogleAuthButton label="Đăng ký nhanh bằng Google" />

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
