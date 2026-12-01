import React, { useEffect, useState, useMemo } from 'react';
import { FaTrashAlt, FaExternalLinkAlt, FaUserCircle, FaSearch, FaFilm, FaLayerGroup } from 'react-icons/fa';
import { getAllComments, deleteAdminComment } from '../../services/adminService';

const Comments = () => {
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState('all'); // 'all' | 'movie' | 'forum'
    const [search, setSearch] = useState('');

    const fetchComments = async () => {
        const data = await getAllComments();
        setComments(data || []);
        setLoading(false);
    };

    useEffect(() => {
        let active = true;
        getAllComments().then((data) => {
            if (!active) return;
            setComments(data || []);
            setLoading(false);
        });
        return () => { active = false; };
    }, []);

    const handleDelete = async (id) => {
        if (window.confirm('Xóa bình luận này?')) {
            await deleteAdminComment(id);
            fetchComments();
        }
    };

    const filteredComments = useMemo(() => {
        const q = search.trim().toLowerCase();
        return comments.filter((c) => {
            const isForum = typeof c.movie_slug === 'string' && c.movie_slug.startsWith('forum-review-');
            if (filterType === 'forum' && !isForum) return false;
            if (filterType === 'movie' && isForum) return false;
            if (!q) return true;
            return (
                String(c.username || '').toLowerCase().includes(q) ||
                String(c.content || '').toLowerCase().includes(q) ||
                String(c.movie_slug || '').toLowerCase().includes(q)
            );
        });
    }, [comments, filterType, search]);

    const formatDate = (dateString) => new Date(dateString).toLocaleString('vi-VN');

    if (loading) {
        return (
            <div className="text-white p-8 flex justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-600"></div>
            </div>
        );
    }

    return (
        <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h1 className="text-2xl font-black text-white border-l-4 border-red-600 pl-3">
                    Quản Lý Bình Luận <span className="text-gray-500 text-lg font-normal">({filteredComments.length})</span>
                </h1>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-[#161616] p-1 rounded-xl border border-white/10">
                        {[
                            { id: 'all', label: 'Tất cả' },
                            { id: 'movie', label: 'Phim' },
                            { id: 'forum', label: 'Diễn đàn' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilterType(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                    filterType === tab.id ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full sm:w-56">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm nội dung, user, slug..."
                            className="w-full bg-[#111] border border-white/20 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-red-600 outline-none"
                        />
                        <FaSearch className="absolute left-3 top-2.5 text-gray-500 text-xs" />
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                {filteredComments.length > 0 ? filteredComments.map((cmt) => {
                    const isForum = typeof cmt.movie_slug === 'string' && cmt.movie_slug.startsWith('forum-review-');
                    const reviewId = isForum ? cmt.movie_slug.replace('forum-review-', '') : null;
                    const targetHref = isForum
                        ? `/dien-dan?post=${reviewId}&openComments=1`
                        : `/phim/${cmt.movie_slug}`;

                    return (
                        <div key={cmt.id} className="bg-[#161616] p-4 rounded-xl border border-white/5 flex gap-3 sm:gap-4 hover:border-white/20 transition shadow-lg">
                            <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10 flex-shrink-0 bg-gray-800">
                                {cmt.avatar ? (
                                    <img src={cmt.avatar} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-500"><FaUserCircle /></div>
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                    <span className="font-bold text-white text-sm">{cmt.username}</span>
                                    {cmt.role === 'admin' && <span className="text-[9px] bg-red-600 px-1.5 rounded text-white font-bold">ADMIN</span>}

                                    <a
                                        href={targetHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className={`text-xs font-bold hover:underline flex items-center gap-1 border px-2 py-0.5 rounded ${
                                            isForum
                                                ? 'text-amber-300 border-amber-500/30 bg-amber-500/10'
                                                : 'text-blue-400 border-blue-500/30 bg-blue-500/10'
                                        }`}
                                    >
                                        {isForum ? <FaLayerGroup size={10} /> : <FaFilm size={10} />}
                                        <span>{isForum ? `Bài Diễn đàn #${reviewId}` : cmt.movie_slug}</span>
                                        <FaExternalLinkAlt size={8} />
                                    </a>

                                    {!isForum && cmt.episode_slug && (
                                        <span className="text-[10px] text-gray-400 bg-white/5 px-1.5 py-0.5 rounded">
                                            {cmt.episode_slug}
                                        </span>
                                    )}

                                    <span className="text-[10px] text-gray-500 ml-auto">{formatDate(cmt.created_at)}</span>
                                </div>
                                <p className="text-gray-300 text-sm bg-black/30 p-3 rounded-lg border border-white/5 mt-2 break-words">{cmt.content}</p>
                            </div>
                            <button
                                onClick={() => handleDelete(cmt.id)}
                                className="self-start text-gray-500 hover:text-red-500 p-2 hover:bg-red-500/10 rounded transition shrink-0"
                                title="Xóa vĩnh viễn"
                            >
                                <FaTrashAlt />
                            </button>
                        </div>
                    );
                }) : (
                    <div className="p-10 text-center text-gray-500 bg-[#161616] rounded-xl border border-white/5">
                        Chưa có bình luận nào khớp bộ lọc.
                    </div>
                )}
            </div>
        </div>
    );
};

export default Comments;
