import React, { useEffect, useState } from 'react';
import { FaBell, FaPaperPlane, FaUsers, FaUser, FaCheckCircle, FaHistory } from 'react-icons/fa';
import { sendAdminNotification, getAdminNotificationHistory } from '../../services/adminService';

const LINK_PRESETS = [
    { label: 'Trang chủ', value: '/' },
    { label: 'Diễn đàn', value: '/dien-dan' },
    { label: 'Rạp Phim', value: '/watch-party' },
    { label: 'Tủ phim', value: '/tu-phim' },
    { label: 'Hồ sơ / Giao diện', value: '/ho-so' },
];

const AdminNotifications = () => {
    const [target, setTarget] = useState('all'); // 'all' | 'user'
    const [identifier, setIdentifier] = useState('');
    const [title, setTitle] = useState('');
    const [message, setMessage] = useState('');
    const [link, setLink] = useState('/dien-dan');
    const [submitting, setSubmitting] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [history, setHistory] = useState([]);

    const loadHistory = async () => {
        const list = await getAdminNotificationHistory();
        setHistory(Array.isArray(list) ? list : []);
    };

    useEffect(() => { loadHistory(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setStatusMsg('');

        if (!title.trim()) {
            setErrorMsg('Vui lòng nhập tiêu đề thông báo.');
            return;
        }
        if (target === 'user' && !identifier.trim()) {
            setErrorMsg('Vui lòng nhập username, email hoặc ID người nhận.');
            return;
        }
        if (link.trim() && !link.trim().startsWith('/')) {
            setErrorMsg('Đường dẫn đích phải bắt đầu bằng dấu / (ví dụ: /dien-dan).');
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                target,
                title: title.trim(),
                message: message.trim(),
                link: link.trim() || null,
            };
            if (target === 'user') {
                if (/^\d+$/.test(identifier.trim())) payload.userId = Number(identifier.trim());
                else payload.identifier = identifier.trim();
            }

            const res = await sendAdminNotification(payload);
            setStatusMsg(res?.message || 'Đã gửi thông báo thành công!');
            setTitle('');
            setMessage('');
            if (target === 'user') setIdentifier('');
            loadHistory();
        } catch (err) {
            setErrorMsg(typeof err === 'string' ? err : 'Không thể gửi thông báo.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-8">
            <h1 className="text-2xl font-black text-white border-l-4 border-red-600 pl-3 flex items-center gap-3">
                Gửi Thông Báo Hệ Thống
            </h1>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* FORM GỬI */}
                <form onSubmit={handleSubmit} className="lg:col-span-7 bg-[#161616] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setTarget('all')}
                            className={`flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold border transition ${
                                target === 'all'
                                    ? 'bg-red-600/20 border-red-500 text-white'
                                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                            }`}
                        >
                            <FaUsers /> Toàn bộ thành viên
                        </button>
                        <button
                            type="button"
                            onClick={() => setTarget('user')}
                            className={`flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold border transition ${
                                target === 'user'
                                    ? 'bg-red-600/20 border-red-500 text-white'
                                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                            }`}
                        >
                            <FaUser /> 1 thành viên cụ thể
                        </button>
                    </div>

                    {target === 'user' && (
                        <div>
                            <label className="block text-xs font-bold text-gray-400 mb-1.5">Username, Email hoặc ID người nhận</label>
                            <input
                                type="text"
                                value={identifier}
                                onChange={(e) => setIdentifier(e.target.value)}
                                placeholder="Ví dụ: bebokaka99 hoặc nq20k2@gmail.com"
                                className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:border-red-500 outline-none"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-bold text-gray-400 mb-1.5">Tiêu đề thông báo *</label>
                        <input
                            type="text"
                            maxLength={200}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ví dụ: PhimVietHay cập nhật tính năng Cộng đồng mới!"
                            className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:border-red-500 outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-400 mb-1.5">Nội dung chi tiết</label>
                        <textarea
                            rows={3}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Nhập nội dung gửi tới chuông thông báo..."
                            className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:border-red-500 outline-none resize-y"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-400 mb-1.5">Đường dẫn khi bấm vào thông báo (tuỳ chọn)</label>
                        <input
                            type="text"
                            value={link}
                            onChange={(e) => setLink(e.target.value)}
                            placeholder="/dien-dan"
                            className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2 text-sm text-white focus:border-red-500 outline-none mb-2"
                        />
                        <div className="flex flex-wrap gap-1.5">
                            {LINK_PRESETS.map((p) => (
                                <button
                                    key={p.value}
                                    type="button"
                                    onClick={() => setLink(p.value)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                        link === p.value
                                            ? 'bg-red-600/20 border-red-500/50 text-red-300'
                                            : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {errorMsg && (
                        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs font-bold">
                            {errorMsg}
                        </div>
                    )}
                    {statusMsg && (
                        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                            <FaCheckCircle /> {statusMsg}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                    >
                        <FaPaperPlane /> {submitting ? 'Đang gửi...' : target === 'all' ? 'Gửi tới toàn bộ thành viên' : 'Gửi tới thành viên'}
                    </button>
                </form>

                {/* LỊCH SỬ GỬI */}
                <div className="lg:col-span-5 bg-[#161616] border border-white/10 rounded-2xl p-5 shadow-xl">
                    <h2 className="text-sm font-black uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-4">
                        <FaHistory className="text-red-500" /> Thông báo hệ thống gần đây
                    </h2>
                    {history.length === 0 ? (
                        <div className="py-10 text-center text-xs text-gray-500">
                            <FaBell className="text-2xl mx-auto mb-2 text-gray-600" />
                            Chưa có thông báo hệ thống nào được gửi.
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
                            {history.map((item) => (
                                <div key={item.id} className="p-3.5 rounded-xl bg-black/35 border border-white/10">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="text-xs font-bold text-white">{item.title}</span>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-gray-300 shrink-0">
                                            {item.recipient_count > 1
                                                ? `${item.recipient_count} người`
                                                : `@${item.single_target_username || '1 user'}`}
                                        </span>
                                    </div>
                                    {item.message && (
                                        <p className="text-xs text-gray-400 mt-1 line-clamp-2">{item.message}</p>
                                    )}
                                    <div className="flex items-center justify-between text-[10px] text-gray-500 mt-2">
                                        <span>Bởi {item.sender_username || 'Admin'} {item.link ? `· ${item.link}` : ''}</span>
                                        <span>{new Date(item.created_at).toLocaleString('vi-VN')}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminNotifications;
