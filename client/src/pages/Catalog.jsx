import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { 
    FaFilter, FaCheck, FaTags, FaTrashAlt, 
    FaLayerGroup, FaGlobe, FaFilm, FaCalendarAlt,
    FaChevronLeft, FaChevronRight, FaChevronDown, FaFire, FaHeart, FaGhost, 
    FaLaughSquint, FaSearch, FaBolt, FaStar, FaTv,
    FaSortAmountDown, FaSortAmountUp
} from 'react-icons/fa';
import MovieGrid from '../components/movies/MovieGrid';
import { MovieGridSkeleton } from '../components/common/Skeleton';
import { getMoviesBySlug, getMenuData } from '../services/movieService';
import { HIDDEN_GENRE_SLUGS, HIDDEN_COUNTRY_SLUGS } from '../config/menuRows';

const FILTER_DATA = {
    type: [
        { name: 'Phim lẻ', value: 'phim-le' },
        { name: 'Phim bộ', value: 'phim-bo' },
        { name: 'Hoạt hình', value: 'hoat-hinh' }
    ],
    years: Array.from({ length: 17 }, (_, i) => 2026 - i).map(y => ({ name: String(y), value: String(y) })),
};

const getHeaderIcon = (title) => {
    const t = (title || '').toLowerCase();
    if (t.includes('hành động')) return <FaFire className="text-red-500" />;
    if (t.includes('tình cảm')) return <FaHeart className="text-pink-500" />;
    if (t.includes('kinh dị')) return <FaGhost className="text-gray-400" />;
    if (t.includes('hài')) return <FaLaughSquint className="text-yellow-400" />;
    if (t.includes('mới') || t.includes('new')) return <FaBolt className="text-blue-400" />;
    if (t.includes('hot') || t.includes('nổi bật')) return <FaStar className="text-yellow-500" />;
    if (t.includes('bộ') || t.includes('series')) return <FaTv className="text-purple-500" />;
    return <FaFilm className="text-[var(--accent)]" />;
};

// Filter Pill: cố định tối đa độ rộng trong ô lưới và thêm "..." nếu quá dài
const FilterPill = ({ label, active, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        title={label}
        className={`w-full max-w-full overflow-hidden px-2.5 py-2 rounded-lg text-xs font-bold transition-all duration-200 border flex items-center justify-center active:scale-95
        ${active
            ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-[0_0_12px_rgba(var(--accent-rgb),0.4)]'
            : 'bg-white/[0.03] text-gray-300 border-white/5 hover:bg-white/10 hover:text-white hover:border-white/15'}`}
    >
        <span className="truncate block w-full text-center">{label}</span>
    </button>
);

// Hàng bộ lọc kiểu Accordion thu gọn giống tab Profile
const FilterAccordionRow = ({
    label,
    icon,
    items,
    activeValue,
    onSelect,
    gridClass,
    disabled = false,
    hint = '',
    defaultOpen = true,
    multiple = false,
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const activeValues = multiple
        ? (Array.isArray(activeValue) ? activeValue : [])
        : (activeValue ? [activeValue] : []);

    const activeLabels = activeValues
        .map((val) => items?.find((it) => (it.slug !== undefined ? it.slug : it.value) === val)?.name)
        .filter(Boolean);

    const badgeText = activeLabels.length > 0 ? activeLabels.join(', ') : '';

    return (
        <div className="border border-white/10 rounded-2xl bg-black/25 overflow-hidden">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition select-none"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 shrink-0">
                        {icon}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-200">{label}</span>
                    {multiple && (
                        <span className="text-[10px] font-semibold text-gray-400 hidden sm:inline">(Chọn nhiều)</span>
                    )}
                    {badgeText && (
                        <span
                            title={badgeText}
                            className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/40 font-bold truncate max-w-[200px]"
                        >
                            {badgeText}
                        </span>
                    )}
                </div>
                <span className={`w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-400 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180 text-white' : ''}`}>
                    <FaChevronDown size={11} />
                </span>
            </button>

            {isOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-white/5">
                    <div className={`${gridClass} ${disabled ? 'opacity-40 pointer-events-none' : ''} max-h-52 overflow-y-auto custom-scrollbar pr-1`}>
                        <FilterPill
                            label="Tất cả"
                            active={activeValues.length === 0}
                            onClick={() => onSelect('')}
                        />
                        {items?.map((item) => {
                            const val = item.slug !== undefined ? item.slug : item.value;
                            return (
                                <FilterPill
                                    key={val}
                                    label={item.name}
                                    active={activeValues.includes(val)}
                                    onClick={() => onSelect(val)}
                                />
                            );
                        })}
                    </div>
                    {disabled && hint && (
                        <p className="text-xs text-gray-500 italic mt-2">{hint}</p>
                    )}
                </div>
            )}
        </div>
    );
};

// Pagination
const Pagination = ({ currentPage, totalPages, onPageChange }) => {
    if (totalPages <= 1) return null;
    let pages = [];
    if (totalPages <= 7) {
        pages = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
        if (currentPage <= 4) pages = [1, 2, 3, 4, 5, '...', totalPages];
        else if (currentPage >= totalPages - 3) pages = [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        else pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
    }

    return (
        <div className="flex justify-center items-center gap-1.5 sm:gap-2 mt-14 pb-10 flex-wrap">
            <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/5 text-gray-400 hover:bg-[var(--accent)] hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"><FaChevronLeft size={10}/></button>
            {pages.map((p, i) => (
                <button
                    key={i}
                    onClick={() => typeof p === 'number' && onPageChange(p)}
                    disabled={typeof p !== 'number'}
                    className={`w-9 h-9 rounded-lg text-sm font-bold flex items-center justify-center transition-all
                    ${p === currentPage
                        ? 'bg-[var(--accent)] text-white shadow-lg shadow-red-900/40'
                        : typeof p === 'number'
                            ? 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                            : 'text-gray-600 bg-transparent cursor-default'}`}
                >
                    {p}
                </button>
            ))}
            <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/5 text-gray-400 hover:bg-[var(--accent)] hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"><FaChevronRight size={10}/></button>
        </div>
    );
};

const parseMultiParam = (raw = '') =>
    String(raw)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

const deriveEffective = (group, slug, searchParams) => {
    const paramType = searchParams.get('type') || '';
    const urlType = (group === 'danh-sach' ? slug : '') || paramType;
    const type = urlType && urlType !== 'phim-moi' && urlType !== 'phim-moi-cap-nhat' ? urlType : '';

    const categories = [...new Set([
        ...(group === 'the-loai' && slug ? parseMultiParam(slug) : []),
        ...parseMultiParam(searchParams.get('category') || ''),
    ])];

    const countries = [...new Set([
        ...(group === 'quoc-gia' && slug ? parseMultiParam(slug) : []),
        ...parseMultiParam(searchParams.get('country') || ''),
    ])];

    const years = [...new Set([
        ...(group === 'nam' && slug ? parseMultiParam(slug) : []),
        ...parseMultiParam(searchParams.get('year') || ''),
    ])];

    let apiSlug = 'phim-moi';
    let apiType = 'danh-sach';

    // Nếu chọn Hoạt hình kèm các thể loại khác -> giao trực tiếp theo đa thể loại gồm 'hoat-hinh'
    const effectiveCats = type === 'hoat-hinh' && categories.length > 0 && !categories.includes('hoat-hinh')
        ? ['hoat-hinh', ...categories]
        : categories;

    if (effectiveCats.length > 0) {
        apiType = 'the-loai';
        apiSlug = effectiveCats[0];
    } else if (type === 'hoat-hinh') {
        apiType = 'danh-sach';
        apiSlug = 'hoat-hinh';
    } else if (countries.length > 0) {
        apiType = 'quoc-gia';
        apiSlug = countries[0];
    } else if (years.length > 0) {
        apiType = 'nam';
        apiSlug = years[0];
    } else if (type) {
        apiType = 'danh-sach';
        apiSlug = type;
    }

    return { apiSlug, apiType, categories, effectiveCats, countries, years, type };
};

const buildFilterParams = (apiType, apiSlug, eff) => {
    const params = {};
    if (eff.effectiveCats?.length > 1) params.categories = eff.effectiveCats;
    if (eff.countries?.length > 1) params.countries = eff.countries;
    if (eff.years?.length > 1) params.years = eff.years;

    const singleCountry = eff.countries?.length === 1 ? eff.countries[0] : '';
    const singleYear = eff.years?.length === 1 ? eff.years[0] : '';

    if (apiType === 'the-loai') {
        if (singleCountry) params.country = singleCountry;
        if (singleYear) params.year = singleYear;
        if (eff.type && eff.type !== 'hoat-hinh') params.type = eff.type;
    } else if (apiType === 'quoc-gia') {
        if (singleYear) params.year = singleYear;
        if (eff.type && eff.type !== 'hoat-hinh') params.type = eff.type;
    } else if (apiType === 'nam') {
        if (eff.type && eff.type !== 'hoat-hinh') params.type = eff.type;
    } else if (apiType === 'danh-sach' && apiSlug === 'hoat-hinh') {
        params.type = 'hoat-hinh';
        if (singleCountry) params.country = singleCountry;
        if (singleYear) params.year = singleYear;
    }
    return params;
};

const deriveTitleAndTags = (eff, menuData) => {
    const tags = [], titleParts = [];
    const pushTag = (label) => { if (label) { tags.push({ label }); titleParts.push(label); } };
    if (eff.type && eff.type !== 'phim-moi') {
        const name = eff.type === 'tv-shows' ? 'Phim Bộ' : FILTER_DATA.type.find(t => t.value === eff.type)?.name;
        pushTag(name);
    }
    (eff.categories || []).forEach((catSlug) => {
        pushTag(menuData.theLoai.find(i => i.slug === catSlug)?.name);
    });
    (eff.countries || []).forEach((cSlug) => {
        pushTag(menuData.quocGia.find(i => i.slug === cSlug)?.name);
    });
    (eff.years || []).forEach((yr) => {
        pushTag(yr);
    });
    return { tags, titleParts };
};

const Catalog = ({ group }) => {
    const { slug } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const currentPage = parseInt(searchParams.get('page')) || 1;
    const urlSort = searchParams.get('sort') === 'year_asc' ? 'year_asc' : 'year_desc';

    const [movies, setMovies] = useState([]);
    const [menuData, setMenuData] = useState({ theLoai: [], quocGia: [] });
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [apiTitle, setApiTitle] = useState('');
    const [showFilter, setShowFilter] = useState(false);
    const [sortOrder, setSortOrder] = useState(urlSort); // Mặc định mới nhất theo năm ('year_desc' | 'year_asc')
    const [selectedFilters, setSelectedFilters] = useState({ categories: [], countries: [], years: [], type: '' });

    useEffect(() => {
        setSortOrder(urlSort);
    }, [urlSort]);

    const visibleGenres = menuData.theLoai.filter(g => !HIDDEN_GENRE_SLUGS.includes(g.slug));
    const visibleCountries = menuData.quocGia.filter(c => !HIDDEN_COUNTRY_SLUGS.includes(c.slug));

    useEffect(() => { getMenuData().then(data => data && setMenuData(data)); }, []);

    useEffect(() => {
        const { categories, countries, years, type } = deriveEffective(group, slug, searchParams);
        setSelectedFilters({ categories, countries, years, type });
    }, [group, slug, searchParams]);

    useEffect(() => {
        window.scrollTo(0, 0);
        const fetchData = async () => {
            setLoading(true);
            try {
                const eff = deriveEffective(group, slug, searchParams);
                const filterParams = buildFilterParams(eff.apiType, eff.apiSlug, eff);

                const data = await getMoviesBySlug(eff.apiSlug, currentPage, eff.apiType, filterParams);
                if (data?.data?.items) {
                    setMovies(data.data.items);
                    setApiTitle(data.data.titlePage || 'Danh sách phim');
                    const pagination = data.data.params?.pagination;
                    if (pagination) setTotalPages(pagination.totalPages || Math.ceil(pagination.totalItems / pagination.totalItemsPerPage) || 1);
                } else { setMovies([]); setTotalPages(1); }
            } catch (error) { console.error(error); setMovies([]); } finally { setLoading(false); }
        };
        fetchData();
    }, [slug, currentPage, group, searchParams]);

    // Sắp xếp mặc định theo năm (Mới nhất: giảm dần; Cũ nhất: tăng dần)
    const sortedMovies = useMemo(() => {
        const list = [...movies];
        list.sort((a, b) => {
            const ya = parseInt(a.year, 10) || (sortOrder === 'year_desc' ? 0 : 9999);
            const yb = parseInt(b.year, 10) || (sortOrder === 'year_desc' ? 0 : 9999);
            return sortOrder === 'year_desc' ? yb - ya : ya - yb;
        });
        return list;
    }, [movies, sortOrder]);

    const handleSortChange = (nextSort) => {
        setSortOrder(nextSort);
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            if (nextSort === 'year_asc') next.set('sort', 'year_asc');
            else next.delete('sort');
            return next;
        });
    };

    const effective = deriveEffective(group, slug, searchParams);
    const { tags: activeTags, titleParts } = deriveTitleAndTags(effective, menuData);
    const title = titleParts.length > 0 ? titleParts.join(' • ') : (apiTitle || 'Danh sách phim');

    const handleApplyFilter = () => {
        const { categories, countries, years, type } = selectedFilters;
        let path = '/danh-sach/phim-moi';
        const params = new URLSearchParams();
        if (categories.length > 0) {
            path = `/the-loai/${categories[0]}`;
            if (categories.length > 1) params.set('category', categories.join(','));
            if (type) params.set('type', type);
            if (countries.length > 0) params.set('country', countries.join(','));
            if (years.length > 0) params.set('year', years.join(','));
        } else if (type === 'hoat-hinh') {
            path = '/danh-sach/hoat-hinh';
            if (countries.length > 0) params.set('country', countries.join(','));
            if (years.length > 0) params.set('year', years.join(','));
        } else if (countries.length > 0) {
            path = `/quoc-gia/${countries[0]}`;
            if (countries.length > 1) params.set('country', countries.join(','));
            if (type) params.set('type', type);
            if (years.length > 0) params.set('year', years.join(','));
        } else if (type) {
            path = `/danh-sach/${type}`;
            if (years.length > 0) params.set('year', years.join(','));
        } else if (years.length > 0) {
            path = '/danh-sach/phim-moi';
            params.set('year', years.join(','));
        }
        if (sortOrder === 'year_asc') params.set('sort', 'year_asc');
        params.set('page', '1');
        navigate(`${path}?${params.toString()}`);
        setShowFilter(false);
    };

    const handleClearFilter = () => {
        setSelectedFilters({ categories: [], countries: [], years: [], type: '' });
        setSortOrder('year_desc');
        navigate('/danh-sach/phim-moi');
        setShowFilter(false);
    };

    const toggleMultiFilter = (key, val) => {
        setSelectedFilters((prev) => {
            if (!val) return { ...prev, [key]: [] };
            const current = prev[key] || [];
            const exists = current.includes(val);
            const next = exists ? current.filter((item) => item !== val) : [...current, val];
            return { ...prev, [key]: next };
        });
    };

    const setFilterValue = (key, value) => {
        setSelectedFilters(prev => ({
            ...prev,
            [key]: value === '' ? '' : (prev[key] === value ? '' : value),
        }));
    };

    const handlePageChange = (newPage) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setSearchParams(prev => { prev.set('page', newPage); return prev; });
        }
    };

    return (
        <div className="min-h-screen text-white font-sans relative bg-transparent">
            <Helmet>
                <title>{title ? `${title} | PhimVietHay` : 'Danh sách phim - PhimVietHay'}</title>
                <meta name="description" content={`Xem danh sách ${title} mới nhất...`} />
            </Helmet>

            <div className="pt-24 px-4 md:px-8 container mx-auto pb-20">
                
                {/* 1. HEADER TIÊU ĐỀ & THANH SẮP XẾP THEO NĂM */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-6 border-b border-white/10 pb-6 relative">
                    <div className="relative z-10 w-full md:w-auto">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="h-[2px] w-8 bg-[var(--accent)]"></div>
                            <span className="text-xs font-bold text-[var(--accent)] uppercase tracking-[0.2em]">Khám phá vũ trụ phim</span>
                        </div>

                        <div className="flex items-center gap-3.5 md:gap-5">
                            <div className="flex-shrink-0 w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md shadow-xl flex items-center justify-center text-2xl md:text-3xl">
                                {getHeaderIcon(title)}
                            </div>
                            <h1 className="flex-1 text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tight text-white line-clamp-2 md:line-clamp-1">
                                {title || 'Kho Phim'}
                            </h1>
                        </div>
                    </div>

                    {/* Chọn Sắp xếp theo năm (Mặc định: Mới nhất) */}
                    <div className="flex items-center gap-2 bg-black/40 border border-white/10 p-1.5 rounded-xl backdrop-blur-xl self-start md:self-auto">
                        <button
                            type="button"
                            onClick={() => handleSortChange('year_desc')}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                                sortOrder === 'year_desc'
                                    ? 'bg-[var(--accent)] text-white shadow-md'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <FaSortAmountDown className="text-[11px]" /> Mới nhất (Năm)
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSortChange('year_asc')}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                                sortOrder === 'year_asc'
                                    ? 'bg-[var(--accent)] text-white shadow-md'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <FaSortAmountUp className="text-[11px]" /> Cũ nhất (Năm)
                        </button>
                    </div>
                </div>

                {/* 2. THANH BẬT / TẮT BỘ LỌC KIỂU ACCORDION GIỐNG PROFILE */}
                <div className={`mb-8 border rounded-2xl transition-all duration-200 overflow-hidden backdrop-blur-xl ${showFilter ? 'bg-white/[0.04] border-white/20 shadow-2xl' : 'bg-black/40 border-white/10 hover:bg-white/[0.04]'}`}>
                    <button
                        type="button"
                        onClick={() => setShowFilter(!showFilter)}
                        className="w-full p-4 flex items-center justify-between gap-3 text-left select-none"
                    >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 border bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]">
                                <FaFilter />
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="font-bold text-sm text-white">Bộ lọc tìm kiếm</h3>
                                    {activeTags.map((tag, idx) => (
                                        <span key={idx} className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-white/10 text-gray-200 border border-white/10 truncate max-w-[140px]">
                                            {tag.label}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-[11px] text-gray-400 truncate mt-0.5">
                                    Lọc theo loại hình, quốc gia, thể loại hoặc năm phát hành
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider hidden sm:inline">
                                {showFilter ? 'Thu gọn' : 'Mở bộ lọc'}
                            </span>
                            <span className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-gray-300 transition-transform duration-300 ${showFilter ? 'rotate-180 text-white' : ''}`}>
                                <FaChevronDown size={12} />
                            </span>
                        </div>
                    </button>

                    {showFilter && (
                        <div className="p-4 sm:p-6 pt-2 border-t border-white/10 space-y-3 animate-fade-in">
                            <FilterAccordionRow
                                label="Loại hình"
                                icon={<FaLayerGroup className="text-blue-400" />}
                                items={FILTER_DATA.type}
                                activeValue={selectedFilters.type}
                                onSelect={(val) => setFilterValue('type', val)}
                                gridClass="grid grid-cols-2 sm:grid-cols-4 gap-2"
                                defaultOpen={true}
                            />
                            <FilterAccordionRow
                                label="Thể loại"
                                icon={<FaTags className="text-yellow-400" />}
                                items={visibleGenres}
                                activeValue={selectedFilters.categories}
                                onSelect={(val) => toggleMultiFilter('categories', val)}
                                gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-1.5"
                                defaultOpen={true}
                                multiple={true}
                            />
                            <FilterAccordionRow
                                label="Quốc gia"
                                icon={<FaGlobe className="text-green-400" />}
                                items={visibleCountries}
                                activeValue={selectedFilters.countries}
                                onSelect={(val) => toggleMultiFilter('countries', val)}
                                gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-1.5"
                                defaultOpen={false}
                                multiple={true}
                            />
                            <FilterAccordionRow
                                label="Năm phát hành"
                                icon={<FaCalendarAlt className="text-purple-400" />}
                                items={FILTER_DATA.years}
                                activeValue={selectedFilters.years}
                                onSelect={(val) => toggleMultiFilter('years', val)}
                                gridClass="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 gap-1.5"
                                defaultOpen={false}
                                multiple={true}
                            />

                            <div className="pt-3 flex flex-col sm:flex-row justify-end gap-2.5 border-t border-white/10">
                                <button
                                    type="button"
                                    onClick={handleClearFilter}
                                    className="px-6 py-2.5 rounded-xl font-bold text-gray-300 bg-white/5 hover:bg-white/10 transition flex items-center justify-center gap-2 text-xs w-full sm:w-auto"
                                >
                                    <FaTrashAlt /> Đặt lại
                                </button>
                                <button
                                    type="button"
                                    onClick={handleApplyFilter}
                                    className="bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] text-white px-8 py-2.5 rounded-xl font-bold shadow-lg transition flex items-center justify-center gap-2 text-xs w-full sm:w-auto hover:opacity-95"
                                >
                                    <FaCheck /> Áp dụng bộ lọc
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. KẾT QUẢ */}
                {loading ? <div className="py-10"><MovieGridSkeleton /></div> : (
                    <>
                        {sortedMovies.length > 0 ? (
                            <MovieGrid movies={sortedMovies} />
                        ) : (
                            <div className="py-24 text-center border-2 border-dashed border-white/10 rounded-3xl bg-black/25">
                                <div className="inline-block p-6 rounded-full bg-white/5 mb-4 animate-bounce"><FaSearch className="text-4xl text-gray-600"/></div>
                                <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">Không tìm thấy phim</h3>
                                <p className="text-gray-400 text-sm mb-6 max-w-md mx-auto">Chúng tôi không tìm thấy kết quả nào phù hợp với bộ lọc của bạn.</p>
                                <button onClick={handleClearFilter} className="text-[var(--accent)] font-bold hover:underline text-sm">Xóa bộ lọc và thử lại</button>
                            </div>
                        )}
                        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} />
                    </>
                )}
            </div>
        </div>
    );
};

export default Catalog;
