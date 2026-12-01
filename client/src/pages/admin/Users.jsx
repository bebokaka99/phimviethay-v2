import React, { useEffect, useState, useCallback } from 'react';
import {
    FaTrashAlt, FaCrown, FaArrowUp, FaArrowDown, FaBan, FaUnlock,
    FaClock, FaUser, FaSearch, FaChevronLeft, FaChevronRight, FaTimes, FaBolt
} from 'react-icons/fa';
import { getAllUsers, deleteUser, updateUserRole, banUser, addUserExp } from '../../services/adminService';
import { getCurrentUser } from '../../services/authService';
import { useDebounce } from '../../hooks/useDebounce';
import { calculateLevel } from '../../utils/levelUtils';

const BanModal = ({ isOpen, onClose, onConfirm, username }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
            <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-6 w-full max-w-sm shadow-2xl">
                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                    <FaBan className="text-red-500" /> Cấm tài khoản
                </h3>
                <p className="text-gray-400 text-sm mb-6">
                    Chọn thời gian cấm đối với user <span className="text-white font-bold">{username}</span>:
                </p>
                <div className="grid grid-cols-2 gap-3 mb-6">
                    {[1, 3, 7, 30].map((day) => (
                        <button
                            key={day}
                            onClick={() => onConfirm(day)}
                            className="bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 py-2 rounded-lg text-sm font-bold transition"
                        >
                            {day} Ngày
                        </button>
                    ))}
                    <button
                        onClick={() => onConfirm(36500)}
                        className="col-span-2 bg-red-900/20 hover:bg-red-900/40 border border-red-500/30 text-red-500 py-2 rounded-lg text-sm font-bold transition"
                    >
                        VĨNH VIỄN (100 Năm)
                    </button>
                </div>
                <button onClick={onClose} className="w-full py-2 bg-transparent text-gray-500 hover:text-white text-sm font-bold">
                    Hủy bỏ
                </button>
            </div>
        </div>
    );
};

const ExpModal = ({ isOpen, onClose, onSubmit, user, submitting }) => {
    const [delta, setDelta] = useState(25);
    const [reason, setReason] = useState('');

    if (!isOpen || !user) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        const num = parseInt(delta, 10);
        if (!num || num === 0) return;
        onSubmit(num, reason);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
            <form onSubmit={handleFormSubmit} className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <FaBolt className="text-amber-400" /> Thưởng / Chỉnh EXP
                    </h3>
                    <button type="button" onClick={onClose} className="text-gray-400 hover:text-white p-1">
                        <FaTimes />
                    </button>
                </div>
                <p className="text-xs text-gray-400">
                    Thành viên: <strong className="text-white">{user.username}</strong> (hiện có <strong className="text-amber-400">{user.exp || 0} EXP</strong>)
                </p>

                <div className="flex flex-wrap gap-2">
                    {[10, 25, 50, 100, 250].map((val) => (
                        <button
                            key={val}
                            type="button"
                            onClick={() => setDelta(val)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                                Number(delta) === val
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                    : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                            }`}
                        >
                            +{val} EXP
                        </button>
                    ))}
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-400 mb-1">Số EXP (+ thưởng, - trừ)</label>
                    <input
                        type="number"
                        value={delta}
                        onChange={(e) => setDelta(e.target.value)}
                        className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white focus:border-amber-400 outline-none"
                    />
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-400 mb-1">Lý do (tuỳ chọn — hiện trong thông báo user)</label>
                    <input
                        type="text"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Ví dụ: Review phim cực chất tuần này"
                        className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white focus:border-amber-400 outline-none"
                    />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white">
                        Hủy
                    </button>
                    <button
                        type="submit"
                        disabled={submitting || !parseInt(delta, 10)}
                        className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black transition disabled:opacity-50"
                    >
                        {submitting ? 'Đang lưu...' : 'Xác nhận'}
                    </button>
                </div>
            </form>
        </div>
    );
};

const Users = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pagination, setPagination] = useState({});
    const [toast, setToast] = useState('');

    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebounce(search, 400);

    const [isBanModalOpen, setIsBanModalOpen] = useState(false);
    const [expModalUser, setExpModalUser] = useState(null);
    const [expSubmitting, setExpSubmitting] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);

    const currentUser = getCurrentUser();
    const isSuperAdmin = currentUser?.role === 'super_admin';

    const showNotice = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 3500);
    };

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        const res = await getAllUsers(page, debouncedSearch, 10);
        if (res?.data) {
            setUsers(res.data);
            setPagination(res.pagination || {});
        }
        setLoading(false);
    }, [page, debouncedSearch]);

    useEffect(() => { fetchUsers(); }, [fetchUsers]);

    const getRemainingTime = (dateString) => {
        if (!dateString) return null;
        const end = new Date(dateString).getTime();
        const now = Date.now();
        if (end <= now) return null;
        const distance = end - now;
        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        if (days > 365) return 'Vĩnh viễn';
        if (days > 0) return `${days} ngày ${hours} giờ`;
        return `${hours} giờ`;
    };

    const openBanModal = (user) => { setSelectedUser(user); setIsBanModalOpen(true); };
    const handleConfirmBan = async (days) => {
        setIsBanModalOpen(false);
        if (selectedUser && await banUser(selectedUser.id, days)) {
            fetchUsers();
        }
    };
    const handleUnban = async (user) => {
        if (window.confirm(`Mở khóa ngay cho ${user.username}?`)) {
            if (await banUser(user.id, 0)) fetchUsers();
        }
    };
    const handleDelete = async (id) => {
        if (window.confirm('Xóa vĩnh viễn user này?')) {
            try {
                if (await deleteUser(id)) fetchUsers();
            } catch (err) {
                alert(typeof err === 'string' ? err : 'Lỗi xóa user');
            }
        }
    };

    const handleRoleChange = async (user, newRole) => {
        let confirmMsg = '';
        if (newRole === 'super_admin') {
            confirmMsg = `⚠️ CẢNH BÁO: Bạn đang trao quyền TỐI CAO (Super Admin) cho ${user.username}.\n\nHọ sẽ có toàn quyền quản lý hệ thống. Bạn có chắc chắn không?`;
        } else if (newRole === 'admin') {
            confirmMsg = `Nâng cấp ${user.username} lên làm Admin (Quản trị viên)?`;
        } else {
            confirmMsg = `Hạ cấp ${user.username} xuống thành User thường?`;
        }

        if (window.confirm(confirmMsg)) {
            if (await updateUserRole(user.id, newRole)) fetchUsers();
        }
    };

    const handleExpSubmit = async (delta, reason) => {
        if (!expModalUser) return;
        setExpSubmitting(true);
        try {
            const res = await addUserExp(expModalUser.id, delta, reason);
            showNotice(res?.message || 'Đã cập nhật EXP!');
            setExpModalUser(null);
            fetchUsers();
        } catch (err) {
            alert(typeof err === 'string' ? err : 'Không thể cập nhật EXP');
        } finally {
            setExpSubmitting(false);
        }
    };

    return (
        <div>
            {toast && (
                <div className="fixed top-6 right-6 z-[200] bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-xl text-xs font-bold shadow-2xl">
                    {toast}
                </div>
            )}

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <h1 className="text-2xl font-black text-white border-l-4 border-red-600 pl-3">
                    Quản Lý Người Dùng <span className="text-gray-500 text-lg font-normal ml-2">({pagination.totalItems || 0})</span>
                </h1>
                <div className="relative w-full md:w-72">
                    <input
                        type="text"
                        placeholder="Tìm username, email..."
                        className="w-full bg-[#111] border border-white/20 rounded-lg pl-10 pr-8 py-2 text-sm text-white focus:border-red-600 focus:outline-none transition"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    />
                    <FaSearch className="absolute left-3 top-2.5 text-gray-500 text-xs" />
                    {search && (
                        <FaTimes
                            className="absolute right-3 top-2.5 text-gray-500 hover:text-white cursor-pointer text-xs"
                            onClick={() => { setSearch(''); setPage(1); }}
                        />
                    )}
                </div>
            </div>

            <div className="bg-[#161616] rounded-xl border border-white/10 overflow-x-auto shadow-lg min-h-[400px]">
                <table className="w-full min-w-[680px] text-left text-sm text-gray-400">
                    <thead className="bg-white/5 text-white uppercase font-bold text-xs">
                        <tr>
                            <th className="p-4">User Info</th>
                            <th className="p-4 text-center">Cấp / EXP</th>
                            <th className="p-4 text-center">Vai trò</th>
                            <th className="p-4 text-center">Trạng thái</th>
                            <th className="p-4 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {loading ? (
                            <tr><td colSpan="5" className="p-10 text-center">Đang tải dữ liệu...</td></tr>
                        ) : users.length === 0 ? (
                            <tr><td colSpan="5" className="p-10 text-center">Không tìm thấy user nào.</td></tr>
                        ) : (
                            users.map((user) => {
                                const remaining = getRemainingTime(user.banned_until);
                                const isBanned = remaining !== null;
                                const lvl = calculateLevel(user.exp || 0);

                                return (
                                    <tr key={user.id} className={`transition group ${isBanned ? 'bg-red-950/10' : 'hover:bg-white/5'}`}>
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-800 border border-white/10 shrink-0">
                                                    {user.avatar ? (
                                                        <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center"><FaUser /></div>
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-white flex items-center gap-2">
                                                        {user.fullname || user.username}
                                                        <span className="text-[11px] font-normal text-gray-500">@{user.username}</span>
                                                        {user.id === currentUser.id && (
                                                            <span className="text-[9px] text-green-500 border border-green-500 px-1 rounded">YOU</span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-gray-500">{user.email}</div>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="p-4 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="text-xs font-bold text-amber-400">Cấp {lvl.level} • {user.exp || 0} EXP</span>
                                                <span className="text-[10px] text-gray-500">{lvl.title}</span>
                                            </div>
                                        </td>

                                        <td className="p-4 text-center">
                                            {user.role === 'super_admin' ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold bg-yellow-500/10 text-yellow-500 border border-yellow-500/30"><FaCrown /> SUPER ADMIN</span>
                                            ) : user.role === 'admin' ? (
                                                <span className="inline-block px-2 py-1 rounded text-[10px] font-bold bg-red-600/10 text-red-500 border border-red-600/30">ADMIN</span>
                                            ) : (
                                                <span className="inline-block px-2 py-1 rounded text-[10px] font-bold bg-blue-600/10 text-blue-500 border border-blue-600/30">USER</span>
                                            )}
                                        </td>

                                        <td className="p-4 text-center">
                                            {isBanned ? (
                                                <div className="inline-flex items-center gap-1.5 text-red-400 bg-red-950/40 px-2 py-1 rounded border border-red-500/20 text-xs font-bold animate-pulse"><FaClock /> {remaining}</div>
                                            ) : (
                                                <span className="text-green-500 text-xs font-bold">● Hoạt động</span>
                                            )}
                                        </td>

                                        <td className="p-4 text-right">
                                            <div className="flex justify-end gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpModalUser(user)}
                                                    className="p-2 text-amber-400 hover:bg-amber-500/10 rounded transition"
                                                    title="Thưởng / chỉnh EXP"
                                                >
                                                    <FaBolt />
                                                </button>

                                                {user.id !== currentUser.id && (isSuperAdmin || user.role === 'user') && (
                                                    isBanned ? (
                                                        <button onClick={() => handleUnban(user)} className="p-2 text-green-400 hover:bg-green-500/10 rounded transition" title="Mở khóa"><FaUnlock /></button>
                                                    ) : (
                                                        <button onClick={() => openBanModal(user)} className="p-2 text-orange-400 hover:bg-orange-500/10 rounded transition" title="Cấm user"><FaBan /></button>
                                                    )
                                                )}

                                                {isSuperAdmin && user.id !== currentUser.id && user.role !== 'super_admin' && (
                                                    <>
                                                        {user.role === 'admin' && (
                                                            <button onClick={() => handleRoleChange(user, 'user')} className="p-2 text-blue-400 hover:bg-blue-500/10 rounded transition" title="Hạ cấp xuống User">
                                                                <FaArrowDown />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleRoleChange(user, user.role === 'user' ? 'admin' : 'super_admin')}
                                                            className={`p-2 rounded transition ${user.role === 'user' ? 'text-green-400 hover:bg-green-500/10' : 'text-yellow-400 hover:bg-yellow-500/10'}`}
                                                            title={user.role === 'user' ? 'Nâng lên Admin' : 'Nâng lên SUPER ADMIN'}
                                                        >
                                                            <FaArrowUp />
                                                        </button>
                                                    </>
                                                )}

                                                {user.role !== 'super_admin' && (isSuperAdmin || (user.role !== 'admin' && user.id !== currentUser.id)) && (
                                                    <button onClick={() => handleDelete(user.id)} className="text-gray-500 hover:text-red-500 hover:bg-red-500/10 p-2 rounded transition" title="Xóa">
                                                        <FaTrashAlt />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {pagination.totalPages > 1 && (
                <div className="flex justify-center mt-6 gap-2">
                    <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition text-white"><FaChevronLeft /></button>
                    <span className="flex items-center px-4 bg-white/5 rounded-lg text-sm font-bold text-gray-300">Trang {page} / {pagination.totalPages}</span>
                    <button disabled={page === pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition text-white"><FaChevronRight /></button>
                </div>
            )}

            <BanModal isOpen={isBanModalOpen} onClose={() => setIsBanModalOpen(false)} onConfirm={handleConfirmBan} username={selectedUser?.username} />
            <ExpModal isOpen={Boolean(expModalUser)} onClose={() => setExpModalUser(null)} onSubmit={handleExpSubmit} user={expModalUser} submitting={expSubmitting} />
        </div>
    );
};

export default Users;
