import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getAdminStats } from '../../services/adminService';
import {
    FaUsers, FaComments, FaHeart, FaEye, FaSpinner,
    FaLayerGroup, FaChartLine, FaBell, FaArrowRight
} from 'react-icons/fa';

const StatCard = ({ title, value, subtitle, icon, color }) => (
    <div className="bg-[#161616] p-5 rounded-2xl border border-white/5 shadow-lg flex items-center gap-4 hover:bg-[#1f1f1f] transition-colors">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl shrink-0 ${color} bg-opacity-20`}>
            {icon}
        </div>
        <div className="min-w-0">
            <p className="text-gray-400 text-[11px] font-bold uppercase tracking-wider mb-0.5 truncate">{title}</p>
            <h3 className="text-2xl sm:text-3xl font-black text-white">{value !== null ? Number(value).toLocaleString() : '-'}</h3>
            {subtitle && <p className="text-[11px] text-gray-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
    </div>
);

const METRIC_SERIES = [
    { key: 'views', label: 'Lượt xem', colorClass: 'bg-purple-500', dotClass: 'bg-purple-400' },
    { key: 'community', label: 'Cộng đồng (Bài + BL)', colorClass: 'bg-emerald-500', dotClass: 'bg-emerald-400' },
    { key: 'users', label: 'Thành viên mới', colorClass: 'bg-blue-500', dotClass: 'bg-blue-400' },
];

const Dashboard = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeMetric, setActiveMetric] = useState('all');

    useEffect(() => {
        getAdminStats()
            .then((data) => setStats(data))
            .catch((err) => console.error('Dashboard Error:', err))
            .finally(() => setLoading(false));
    }, []);

    const trend = useMemo(() => (Array.isArray(stats?.dailyTrend) ? stats.dailyTrend : []), [stats]);

    const visibleSeries = useMemo(
        () => (activeMetric === 'all' ? METRIC_SERIES : METRIC_SERIES.filter((s) => s.key === activeMetric)),
        [activeMetric]
    );

    const maxValue = useMemo(() => {
        let max = 1;
        trend.forEach((day) => {
            visibleSeries.forEach((s) => {
                const v = Number(day[s.key] || 0);
                if (v > max) max = v;
            });
        });
        return max;
    }, [trend, visibleSeries]);

    const totals7d = useMemo(() => {
        return trend.reduce(
            (acc, d) => ({
                views: acc.views + (d.views || 0),
                community: acc.community + (d.community || 0),
                users: acc.users + (d.users || 0),
            }),
            { views: 0, community: 0, users: 0 }
        );
    }, [trend]);

    if (loading) {
        return (
            <div className="flex justify-center p-20">
                <FaSpinner className="animate-spin text-3xl text-gray-500" />
            </div>
        );
    }

    return (
        <div className="animate-fade-in space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="text-2xl md:text-3xl font-black text-white border-l-4 border-red-600 pl-4">
                    Tổng Quan Hệ Thống
                </h1>
                <div className="flex flex-wrap gap-2">
                    <Link
                        to="/admin/reviews"
                        className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center gap-2 transition"
                    >
                        <FaLayerGroup className="text-amber-400" /> Kiểm duyệt Diễn đàn <FaArrowRight size={10} />
                    </Link>
                    <Link
                        to="/admin/notifications"
                        className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-xs font-bold text-red-300 flex items-center gap-2 transition"
                    >
                        <FaBell /> Gửi Thông báo <FaArrowRight size={10} />
                    </Link>
                </div>
            </div>

            {/* STAT CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <StatCard
                    title="Thành viên"
                    value={stats?.totalUsers || 0}
                    subtitle={`+${totals7d.users} trong 7 ngày`}
                    icon={<FaUsers />}
                    color="text-blue-500 bg-blue-500"
                />
                <StatCard
                    title="Bài viết Diễn đàn"
                    value={stats?.totalReviews || 0}
                    subtitle="Đánh giá & thảo luận"
                    icon={<FaLayerGroup />}
                    color="text-amber-500 bg-amber-500"
                />
                <StatCard
                    title="Bình luận"
                    value={stats?.totalComments || 0}
                    subtitle="Phim & Diễn đàn"
                    icon={<FaComments />}
                    color="text-green-500 bg-green-500"
                />
                <StatCard
                    title="Lượt lưu Tủ phim"
                    value={stats?.totalFavorites || 0}
                    subtitle="Theo dõi phim"
                    icon={<FaHeart />}
                    color="text-red-500 bg-red-500"
                />
                <StatCard
                    title="Lượt xem phim"
                    value={stats?.totalViews || 0}
                    subtitle={`+${totals7d.views} trong 7 ngày`}
                    icon={<FaEye />}
                    color="text-purple-500 bg-purple-500"
                />
            </div>

            {/* 7-DAY GROWTH CHART */}
            <div className="bg-[#161616] rounded-2xl border border-white/10 p-5 sm:p-6 shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                            <FaChartLine className="text-red-500" /> Tăng Trưởng 7 Ngày Gần Nhất
                        </h2>
                        <p className="text-xs text-gray-400 mt-1">
                            Tổng 7 ngày: <strong className="text-purple-400">{totals7d.views}</strong> lượt xem ·{' '}
                            <strong className="text-emerald-400">{totals7d.community}</strong> tương tác cộng đồng ·{' '}
                            <strong className="text-blue-400">{totals7d.users}</strong> thành viên mới
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveMetric('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                                activeMetric === 'all'
                                    ? 'bg-red-600 border-red-500 text-white'
                                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                            }`}
                        >
                            Tất cả
                        </button>
                        {METRIC_SERIES.map((s) => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => setActiveMetric(s.key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border flex items-center gap-1.5 ${
                                    activeMetric === s.key
                                        ? 'bg-white/15 border-white/30 text-white'
                                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                                }`}
                            >
                                <span className={`w-2 h-2 rounded-full ${s.dotClass}`} />
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>

                {trend.length === 0 ? (
                    <div className="py-12 text-center text-sm text-gray-500">Chưa có dữ liệu 7 ngày gần nhất.</div>
                ) : (
                    <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-56 pt-6 border-b border-white/10 px-1">
                        {trend.map((day) => (
                            <div key={day.date} className="group relative flex flex-col items-center h-full justify-end">
                                {/* Tooltip on hover */}
                                <div className="hidden group-hover:block absolute -top-2 z-20 -translate-y-full bg-[#0a0e17] border border-white/15 rounded-xl px-2.5 py-2 shadow-2xl text-[11px] whitespace-nowrap pointer-events-none">
                                    <div className="font-bold text-white mb-1">{day.label}</div>
                                    <div className="text-purple-300">Lượt xem: {day.views}</div>
                                    <div className="text-emerald-300">Cộng đồng: {day.community}</div>
                                    <div className="text-blue-300">User mới: {day.users}</div>
                                </div>

                                <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-44">
                                    {visibleSeries.map((s) => {
                                        const val = Number(day[s.key] || 0);
                                        const pct = val > 0 ? Math.max(8, Math.round((val / maxValue) * 100)) : 3;
                                        return (
                                            <div key={s.key} className="flex flex-col items-center justify-end h-full flex-1 max-w-[18px]">
                                                {val > 0 && (
                                                    <span className="text-[9px] font-bold text-gray-400 mb-1 hidden sm:inline">
                                                        {val}
                                                    </span>
                                                )}
                                                <div
                                                    style={{ height: `${pct}%` }}
                                                    className={`w-full rounded-t-md transition-all duration-500 ${
                                                        val > 0 ? `${s.colorClass} opacity-85 group-hover:opacity-100` : 'bg-white/10'
                                                    }`}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                                <span className="text-[10px] sm:text-xs font-semibold text-gray-400 mt-2 mb-1">
                                    {day.label}
                                </span>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-gray-400">
                    {METRIC_SERIES.map((s) => (
                        <div key={s.key} className="flex items-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-sm ${s.colorClass}`} />
                            <span>{s.label}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
