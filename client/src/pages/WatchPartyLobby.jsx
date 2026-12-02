import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
    FaPlus, FaUsers, FaGlobe, FaPlay, FaFilm, FaTimes, FaLock,
    FaSearch, FaDoorOpen, FaExclamationCircle
} from 'react-icons/fa';
import socket from '../services/socket';
import { IMG_URL } from '../services/movieService';
import { getCurrentUser } from '../services/authService';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

const WatchPartyLobby = () => {
    const navigate = useNavigate();
    const [rooms, setRooms] = useState([]);
    const [isCreating, setIsCreating] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [newRoomName, setNewRoomName] = useState('');
    const [isPublic, setIsPublic] = useState(true);
    const [createError, setCreateError] = useState('');

    useLockBodyScroll(isCreating);

    const getUserId = () => {
        const user = getCurrentUser();
        if (user) return user.id || user._id;
        let guestId = localStorage.getItem('wp_guest_id');
        if (!guestId) {
            guestId = `guest_${Math.floor(Math.random() * 100000)}`;
            localStorage.setItem('wp_guest_id', guestId);
        }
        return guestId;
    };

    useEffect(() => {
        socket.connect();
        socket.emit('get_rooms');

        const onListRooms = (data) => setRooms(Array.isArray(data) ? data : []);
        const onUpdateList = () => socket.emit('get_rooms');
        const onRoomCreated = ({ roomId, hostSecret }) => {
            if (roomId && hostSecret) {
                try {
                    sessionStorage.setItem(`wp_host_secret_${roomId}`, hostSecret);
                } catch { /* ignore storage quota errors */ }
            }
            setIsCreating(false);
            navigate(`/watch-party/${roomId}`);
        };

        socket.on('list_rooms', onListRooms);
        socket.on('update_room_list', onUpdateList);
        socket.on('room_created', onRoomCreated);

        return () => {
            socket.off('list_rooms', onListRooms);
            socket.off('update_room_list', onUpdateList);
            socket.off('room_created', onRoomCreated);
        };
    }, [navigate]);

    const handleCreateRoom = (e) => {
        if (e) e.preventDefault();
        const trimmed = newRoomName.trim();
        if (!trimmed) {
            setCreateError('Vui lòng nhập tên phòng trước khi tạo.');
            return;
        }
        setCreateError('');
        const roomId = Math.random().toString(36).substring(2, 8);
        const userId = getUserId();
        socket.emit('create_room', { roomId, roomName: trimmed, isPublic, userId });
    };

    const handleJoinByCode = (e) => {
        e.preventDefault();
        const cleanCode = joinCode.trim().replace(/^#/, '');
        if (!cleanCode) return;
        navigate(`/watch-party/${encodeURIComponent(cleanCode)}`);
    };

    const filteredRooms = rooms.filter((room) =>
        room.roomName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        room.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (room.movie?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="min-h-screen pt-24 pb-16 px-4 md:px-8 font-sans bg-transparent text-white relative">
            <Helmet>
                <title>Rạp Phim Chung (Watch Party) | PhimVietHay</title>
                <meta
                    name="description"
                    content="Tạo phòng xem phim chung miễn phí trên PhimVietHay. Đồng bộ phát video, trò chuyện trực tiếp và thả cảm xúc cùng bạn bè."
                />
            </Helmet>

            <div className="container mx-auto max-w-7xl relative z-10">
                {/* HEADER ĐỒNG BỘ PHONG CÁCH CATALOG / FORUM */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8 border-b border-white/10 pb-6">
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <div className="h-[2px] w-8 bg-[var(--accent)]" />
                            <span className="text-xs font-bold text-[var(--accent)] uppercase tracking-[0.2em]">
                                Rạp chiếu cộng đồng
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md shadow-xl flex items-center justify-center text-2xl text-[var(--accent)] shrink-0">
                                <FaUsers />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                                    Rạp Phim <span className="text-[var(--accent)]">Chung</span>
                                </h1>
                                <p className="text-gray-400 text-xs sm:text-sm mt-0.5">
                                    Tạo phòng xem đồng bộ thời gian thực, trò chuyện và thả cảm xúc cùng bạn bè.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                        {/* Tìm kiếm phòng */}
                        <div className="relative flex-1 sm:w-64">
                            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Tìm phòng hoặc tên phim..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full bg-black/45 border border-white/10 rounded-xl py-2.5 pl-9 pr-8 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 transition backdrop-blur-md"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Xóa tìm kiếm"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-white cursor-pointer"
                                >
                                    <FaTimes size={11} />
                                </button>
                            )}
                        </div>

                        {/* Vào nhanh bằng mã phòng */}
                        <form onSubmit={handleJoinByCode} className="flex items-center gap-1.5">
                            <input
                                type="text"
                                placeholder="Nhập mã phòng..."
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value)}
                                className="w-full sm:w-32 bg-black/45 border border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[var(--accent)] transition font-mono"
                            />
                            <button
                                type="submit"
                                disabled={!joinCode.trim()}
                                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed border border-white/10 text-xs font-bold text-white transition flex items-center gap-1.5 shrink-0 cursor-pointer"
                                title="Vào phòng theo mã"
                            >
                                <FaDoorOpen size={13} /> Vào
                            </button>
                        </form>

                        {/* Tạo phòng */}
                        <button
                            type="button"
                            onClick={() => {
                                setCreateError('');
                                setIsCreating(true);
                            }}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white font-bold text-xs sm:text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                        >
                            <FaPlus size={12} /> Tạo Phòng Mới
                        </button>
                    </div>
                </div>

                {/* MODAL TẠO PHÒNG MỚI (Portal ra body tránh ancestor transform/overflow cắt trên mobile) */}
                {isCreating && createPortal(
                    <div
                        className="fixed inset-0 z-[20000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-fade-in"
                        onClick={() => setIsCreating(false)}
                    >
                        <div
                            className="bg-[#121217] border border-white/15 w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar p-5 sm:p-7 rounded-3xl shadow-2xl relative my-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <button
                                type="button"
                                onClick={() => setIsCreating(false)}
                                aria-label="Đóng"
                                className="absolute top-4 right-4 text-gray-400 hover:text-white transition bg-white/5 hover:bg-white/10 p-2 rounded-full cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>

                            <h2 className="text-xl font-black text-white flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)] flex items-center justify-center text-sm">
                                    <FaFilm />
                                </span>
                                Tạo phòng chiếu mới
                            </h2>
                            <p className="text-gray-400 text-xs mt-1 mb-5">
                                Thiết lập tên phòng và chế độ hiển thị cho bạn bè cùng xem.
                            </p>

                            {createError && (
                                <div className="mb-4 p-3 rounded-xl bg-red-600/15 border border-red-500/35 text-red-300 text-xs flex items-center gap-2">
                                    <FaExclamationCircle className="shrink-0" />
                                    <span>{createError}</span>
                                </div>
                            )}

                            <form onSubmit={handleCreateRoom} className="space-y-4">
                                <div>
                                    <label htmlFor="wp-room-name" className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-1.5 block">
                                        Tên phòng
                                    </label>
                                    <input
                                        id="wp-room-name"
                                        type="text"
                                        maxLength={60}
                                        placeholder="VD: Cày phim đêm cuối tuần..."
                                        value={newRoomName}
                                        onChange={(e) => {
                                            setNewRoomName(e.target.value);
                                            if (createError) setCreateError('');
                                        }}
                                        className="w-full bg-black/45 border border-white/15 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition placeholder-gray-500"
                                        autoFocus
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-2 block">
                                        Quyền riêng tư
                                    </label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setIsPublic(true)}
                                            className={`cursor-pointer border rounded-xl p-3 flex flex-col items-center gap-1.5 transition ${
                                                isPublic
                                                    ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-white shadow'
                                                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
                                            }`}
                                        >
                                            <FaGlobe size={18} className={isPublic ? 'text-[var(--accent)]' : ''} />
                                            <span className="text-xs font-bold">Công khai</span>
                                            <span className="text-[10px] text-gray-400">Hiện ở sảnh chung</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setIsPublic(false)}
                                            className={`cursor-pointer border rounded-xl p-3 flex flex-col items-center gap-1.5 transition ${
                                                !isPublic
                                                    ? 'bg-amber-500/15 border-amber-500 text-white shadow'
                                                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
                                            }`}
                                        >
                                            <FaLock size={18} className={!isPublic ? 'text-amber-400' : ''} />
                                            <span className="text-xs font-bold">Riêng tư</span>
                                            <span className="text-[10px] text-gray-400">Chỉ vào qua link/mã</span>
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] hover:brightness-110 text-white font-bold py-3.5 rounded-xl shadow-lg transition active:scale-[0.98] cursor-pointer text-sm"
                                >
                                    Bắt đầu phòng chiếu
                                </button>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

                {/* DANH SÁCH PHÒNG CÔNG KHAI */}
                {rooms.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-black/40 backdrop-blur-md rounded-3xl border border-dashed border-white/10">
                        <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mb-4">
                            <FaFilm className="text-2xl text-gray-500" />
                        </div>
                        <h3 className="text-lg font-bold text-gray-200">Chưa có phòng công khai nào đang hoạt động</h3>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1 mb-5 max-w-md">
                            Tạo ngay một phòng chiếu để rủ bạn bè vào xem phim và trò chuyện cùng nhau.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setCreateError('');
                                setIsCreating(true);
                            }}
                            className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:brightness-110 text-white text-xs font-bold transition inline-flex items-center gap-2 cursor-pointer"
                        >
                            <FaPlus size={11} /> Tạo phòng đầu tiên
                        </button>
                    </div>
                ) : filteredRooms.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-black/40 backdrop-blur-md rounded-3xl border border-dashed border-white/10">
                        <FaSearch className="text-3xl text-gray-500 mb-3" />
                        <h3 className="text-lg font-bold text-gray-200">Không tìm thấy phòng phù hợp</h3>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1">Thử tìm theo tên phòng, tên phim hoặc mã phòng khác.</p>
                        <button
                            type="button"
                            onClick={() => setSearchTerm('')}
                            className="mt-4 text-[var(--accent)] hover:underline font-bold text-xs cursor-pointer"
                        >
                            Xóa bộ lọc tìm kiếm
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                        {filteredRooms.map((room) => (
                            <div
                                key={room.id}
                                onClick={() => navigate(`/watch-party/${room.id}`)}
                                className="group bg-black/45 backdrop-blur-md border border-white/10 hover:border-[var(--accent)]/60 rounded-2xl overflow-hidden cursor-pointer hover:shadow-2xl transition-all duration-300 flex flex-col h-full"
                            >
                                <div className="aspect-video bg-black/70 relative overflow-hidden">
                                    {room.movie?.thumb ? (
                                        <>
                                            <img
                                                src={`${IMG_URL}${room.movie.thumb}`}
                                                className="w-full h-full object-cover opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                                                alt={room.movie.name}
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                                        </>
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center bg-white/[0.03]">
                                            <FaFilm className="text-3xl text-gray-600 mb-2 group-hover:text-gray-400 transition-colors" />
                                            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                                                Đang chọn phim
                                            </span>
                                        </div>
                                    )}

                                    <div className="absolute top-3 right-3 bg-black/70 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-white/10">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        {room.viewerCount} đang xem
                                    </div>

                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                        <div className="w-12 h-12 bg-[var(--accent)] rounded-full flex items-center justify-center shadow-xl transform scale-75 group-hover:scale-100 transition-transform duration-300">
                                            <FaPlay className="text-white ml-0.5" size={14} />
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 flex-1 flex flex-col">
                                    <h3 className="font-bold text-base text-white line-clamp-1 group-hover:text-[var(--accent)] transition-colors mb-1">
                                        {room.roomName}
                                    </h3>
                                    {room.movie ? (
                                        <p className="text-xs text-gray-400 line-clamp-1 mb-3 flex items-center gap-1.5">
                                            <FaFilm className="text-gray-500 shrink-0" size={11} />
                                            <span className="truncate">{room.movie.name}</span>
                                        </p>
                                    ) : (
                                        <p className="text-xs text-gray-500 mb-3">Phòng sẵn sàng</p>
                                    )}

                                    <div className="mt-auto pt-3 border-t border-white/10 flex justify-between items-center text-xs">
                                        <span className="text-gray-400 inline-flex items-center gap-1.5">
                                            <FaUsers className="text-gray-500" size={12} />
                                            {room.viewerCount} thành viên
                                        </span>
                                        <span className="text-[11px] font-mono text-gray-300 bg-white/5 px-2 py-0.5 rounded border border-white/10">
                                            #{room.id}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default WatchPartyLobby;
