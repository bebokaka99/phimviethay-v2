import React, { useEffect, useState, useCallback } from 'react';
import {
    FaTrashAlt, FaSearch, FaExclamationTriangle, FaStar,
    FaHeart, FaCommentDots, FaExternalLinkAlt, FaChevronLeft, FaChevronRight, FaTimes
} from 'react-icons/fa';
import { getAdminReviews, toggleAdminReviewSpoiler, deleteAdminReview } from '../../services/adminService';
import { useDebounce } from '../../hooks/useDebounce';

const ForumReviews = () => {
    const [reviews, setReviews] = useState([]);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [spoilOnly, setSpoilOnly] = useState(false);
    const debouncedSearch = useDebounce(search, 350);

    const fetchReviews = useCallback(async () => {
        const res = await getAdminReviews(page, debouncedSearch, spoilOnly, 12);
        setReviews(res?.data || []);
        setPagination(res?.pagination || {});
        setLoading(false);
    }, [page, debouncedSearch, spoilOnly]);

    useEffect(() => {
        let active = true;
        getAdminReviews(page, debouncedSearch, spoilOnly, 12).then((res) => {
            if (!active) return;
            setReviews(res?.data || []);
            setPagination(res?.pagination || {});
            setLoading(false);
        });
        return () => { active = false; };
    }, [page, debouncedSearch, spoilOnly]);

    const handleToggleSpoiler = async (id) => {
        try {
            const res = await toggleAdminReviewSpoiler(id);
            setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, is_spoil: res.is_spoil } : r)));
        } catch (err) {
            alert(typeof err === 'string' ? err : 'Lỗi cập nhật Spoiler');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Xóa bài viết Diễn đàn này? (Sẽ xóa cả bình luận và lượt thích của bài)')) return;
        try {
            await deleteAdminReview(id);
            fetchReviews();
        } catch (err) {
            alert(typeof err === 'string' ? err : 'Lỗi xóa bài viết');
        }
    };

    return (
        <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h1 className="text-2xl font-black text-white border-l-4 border-red-600 pl-3">
                    Kiểm Duyệt Diễn Đàn <span className="text-gray-500 text-lg font-normal">({pagination.totalItems || 0})</span>
                </h1>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => { setSpoilOnly((v) => !v); setPage(1); }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                            spoilOnly
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                : 'bg-[#161616] border-white/10 text-gray-400 hover:text-white'
                        }`}
                    >
                        <FaExclamationTriangle className="text-[11px]" /> Chỉ bài Spoiler
                    </button>

                    <div className="relative w-full sm:w-64">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                            placeholder="Tìm tên phim, tác giả, nội dung..."
                            className="w-full bg-[#111] border border-white/20 rounded-xl pl-9 pr-8 py-2 text-xs text-white focus:border-red-600 outline-none"
                        />
                        <FaSearch className="absolute left-3 top-2.5 text-gray-500 text-xs" />
                        {search && (
                            <FaTimes
                                onClick={() => { setSearch(''); setPage(1); }}
                                className="absolute right-3 top-2.5 text-gray-500 hover:text-white cursor-pointer text-xs"
                            />
                        )}
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="p-16 flex justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-600"></div>
                </div>
            ) : reviews.length === 0 ? (
                <div className="bg-[#161616] border border-white/10 rounded-2xl p-10 text-center text-gray-500">
                    Không có bài viết Diễn đàn nào khớp bộ lọc.
                </div>
            ) : (
                <div className="space-y-4">
                    {reviews.map((rev) => (
                        <div key={rev.id} className="bg-[#161616] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-2">
                                    <span className="font-bold text-white text-sm">{rev.fullname || rev.username}</span>
                                    <span className="text-xs text-gray-500">@{rev.username}</span>
                                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 flex items-center gap-1">
                                        <FaStar size={10} /> {rev.rating}/10
                                    </span>
                                    {Boolean(rev.is_spoil) && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                            SPOILER
                                        </span>
                                    )}
                                    <a
                                        href={`/dien-dan?post=${rev.id}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-xs font-bold text-blue-400 hover:underline flex items-center gap-1"
                                    >
                                        {rev.movie_name} <FaExternalLinkAlt size={9} />
                                    </a>
                                    <span className="text-[11px] text-gray-500 ml-auto">
                                        {new Date(rev.created_at).toLocaleString('vi-VN')}
                                    </span>
                                </div>

                                <p className="text-sm text-gray-300 bg-black/30 p-3 rounded-xl border border-white/5 whitespace-pre-line">
                                    {rev.content}
                                </p>

                                <div className="flex items-center gap-4 mt-2.5 text-xs text-gray-500">
                                    <span className="flex items-center gap-1"><FaHeart className="text-red-500" /> {rev.likes_count || 0}</span>
                                    <span className="flex items-center gap-1"><FaCommentDots className="text-sky-400" /> {rev.comments_count || 0} bình luận</span>
                                </div>
                            </div>

                            <div className="flex sm:flex-col items-center sm:items-end justify-end gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => handleToggleSpoiler(rev.id)}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                                        rev.is_spoil
                                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 hover:bg-amber-500/30'
                                            : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                                    }`}
                                >
                                    <FaExclamationTriangle size={11} />
                                    {rev.is_spoil ? 'Gỡ Spoiler' : 'Đánh dấu Spoiler'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(rev.id)}
                                    className="px-3 py-2 rounded-xl text-xs font-bold bg-red-600/15 hover:bg-red-600/30 text-red-400 border border-red-500/30 transition flex items-center gap-1.5"
                                >
                                    <FaTrashAlt size={11} /> Xóa bài
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {pagination.totalPages > 1 && (
                <div className="flex justify-center mt-6 gap-2">
                    <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 text-white"><FaChevronLeft /></button>
                    <span className="flex items-center px-4 bg-white/5 rounded-lg text-sm font-bold text-gray-300">Trang {page} / {pagination.totalPages}</span>
                    <button disabled={page === pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg disabled:opacity-30 text-white"><FaChevronRight /></button>
                </div>
            )}
        </div>
    );
};

export default ForumReviews;
