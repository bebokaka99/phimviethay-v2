import React, { useState, useEffect, useRef } from 'react';
import { FaTimes, FaPaperPlane, FaMagic, FaSpinner } from 'react-icons/fa';
import PetAvatar from './PetAvatar';
import DraggableWalkingPet from './DraggableWalkingPet';
import MoviePickCards from './MoviePickCards';
import { getMoodRecommendations } from '../../services/aiService';
import { getCurrentUser } from '../../services/authService';
import { useTheme } from '../../context/ThemeContext';
import { resolveCompanionConfig } from '../../config/companionPets';
import { calculateLevel } from '../../utils/levelUtils';
import { usePreventScrollBleed } from '../../hooks/usePreventScrollBleed';

const MOOD_CHIPS = [
    { key: 'happy', label: '😂 Cần cười' },
    { key: 'action', label: '🔥 Kịch tính' },
    { key: 'chill', label: '🌸 Chữa lành' },
    { key: 'thriller', label: '👻 Kinh dị' },
    { key: 'night', label: '🌙 Cày đêm' },
    { key: 'anime', label: '✨ Anime' },
];

function getInitialGreeting(userName, petName) {
    const h = new Date().getHours();
    const sen = userName ? `sen ${userName}` : 'sen';
    if (h >= 22 || h < 5) return `Khuya rồi ${sen} ơi! Chọn tâm trạng hoặc nhắn ${petName} tìm phim cày nhé.`;
    if (h < 11) return `Chào buổi sáng ${sen}! Hôm nay ${sen} muốn ${petName} tìm gu phim gì nè?`;
    if (h < 18) return `Nghỉ tay chút nhé ${sen}! Hôm nay tâm trạng ${sen} sao rồi?`;
    return `Tối nay xem gì nào ${sen} ơi? Chọn tâm trạng hoặc nhắn thẳng cho ${petName} nhé!`;
}

const MoodGreetingWidget = () => {
    const [user, setUser] = useState(() => getCurrentUser());
    const themeApi = useTheme();
    const companion = resolveCompanionConfig(themeApi?.theme);

    const userLevel = calculateLevel(user?.exp || 0).level;
    const userName = user?.fullname || user?.username || '';
    const petName = companion.petName;

    const [isOpen, setIsOpen] = useState(false);
    const [petSize, setPetSize] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 640 ? 112 : 128));
    const [teaser, setTeaser] = useState('');
    const [selectedMood, setSelectedMood] = useState('');
    const [customText, setCustomText] = useState('');
    const [loading, setLoading] = useState(false);
    const [petMood, setPetMood] = useState('greeting');
    const [messages, setMessages] = useState([]);
    const [aiPowered, setAiPowered] = useState(false);

    const teaserTimerRef = useRef(null);
    const chatBodyRef = useRef(null);

    usePreventScrollBleed(chatBodyRef, isOpen);

    useEffect(() => {
        const onResize = () => setPetSize(window.innerWidth < 640 ? 112 : 128);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const syncAuth = () => setUser(getCurrentUser());
        window.addEventListener('phimviethay:auth-changed', syncAuth);
        window.addEventListener('storage', syncAuth);
        return () => {
            window.removeEventListener('phimviethay:auth-changed', syncAuth);
            window.removeEventListener('storage', syncAuth);
        };
    }, []);

    useEffect(() => {
        if (!user || !companion.enabled) {
            setIsOpen(false);
            setTeaser('');
            return undefined;
        }
        setMessages([{ role: 'ai', text: getInitialGreeting(userName, petName), picks: [] }]);
        setTeaser(`Tối nay xem gì sen ơi? Bấm ${petName} chọn phim nhé!`);
        teaserTimerRef.current = setTimeout(() => setTeaser(''), 7000);
        return () => {
            if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
        };
    }, [user, companion.enabled, userName, petName]);

    useEffect(() => {
        if (isOpen && chatBodyRef.current) {
            chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
        }
    }, [messages, loading, isOpen]);

    const showBriefBubble = (msg, ms = 3200) => {
        setTeaser(msg);
        if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
        teaserTimerRef.current = setTimeout(() => setTeaser(''), ms);
    };

    const handleAskMood = async (moodKey, userBubbleText = '', customQuery = '') => {
        if (loading) return;
        setSelectedMood(moodKey);
        if (userBubbleText) {
            setMessages((prev) => [...prev.slice(-12), { role: 'user', text: userBubbleText }]);
        }

        setLoading(true);
        setPetMood('talking');
        try {
            const res = await getMoodRecommendations({
                mood: moodKey,
                message: customQuery.trim(),
                hour: new Date().getHours(),
            });
            setPetMood(res?.petMood || 'excited');
            setAiPowered(Boolean(res?.aiPowered));
            setMessages((prev) => [
                ...prev.slice(-12),
                {
                    role: 'ai',
                    text: res?.greeting || `${petName} chọn được mấy phim này nè:`,
                    picks: Array.isArray(res?.picks) ? res.picks : [],
                },
            ]);
        } catch (err) {
            const msg = err?.response?.data?.message || `${petName} hơi nghẽn mạng xíu, sen thử bấm lại nha!`;
            setPetMood('curious_pause');
            setMessages((prev) => [...prev.slice(-12), { role: 'ai', text: msg, picks: [] }]);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmitCustom = (e) => {
        e.preventDefault();
        const text = customText.trim();
        if (!text || loading) return;
        setCustomText('');
        handleAskMood('surprise', text, text);
    };

    if (!user || !companion.enabled) {
        return null;
    }

    return (
        <DraggableWalkingPet
            species={companion.petType}
            mood={isOpen ? 'talking' : petMood}
            pose="front"
            level={userLevel}
            size={petSize}
            canWalk={true}
            pauseWalk={isOpen}
            panelOpen={isOpen}
            onPetClick={() => { setIsOpen((v) => !v); setTeaser(''); }}
            onDropLanded={() => showBriefBubble(`Á! ${petName} hạ cánh hơi choáng nha~ 💫`, 2800)}
            petAriaLabel={`Mở trợ lý ${petName}`}
            petTitle={`Bấm để trò chuyện hoặc kéo thả ${petName}`}
            renderBubble={() => (
                teaser ? (
                    <button
                        type="button"
                        onClick={() => { setIsOpen(true); setTeaser(''); }}
                        className="text-left bg-[#111]/75 backdrop-blur-2xl border border-white/15 text-white text-xs px-3.5 py-2 rounded-2xl shadow-2xl hover:text-amber-300 transition cursor-pointer font-medium leading-snug line-clamp-2"
                    >
                        {teaser}
                    </button>
                ) : null
            )}
            renderPanel={() => (
                <div className="w-[340px] sm:w-[390px] max-w-[calc(100vw-24px)] bg-[#111]/60 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up">
                    {/* Header giống User Dropdown */}
                    <div className="p-3.5 flex items-center justify-between gap-2.5 border-b border-white/10">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <PetAvatar species={companion.petType} pose="front" mood={petMood} level={userLevel} size={44} className="shrink-0" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                                    {petName}
                                    <span className="bg-white/10 border border-white/15 text-amber-300 text-[10px] px-2 py-0.5 rounded-full font-semibold">
                                        {aiPowered ? 'Gemini' : companion.meta.label}
                                    </span>
                                </p>
                                <p className="text-[11px] text-gray-400 truncate">
                                    {userName} • ⚡ Cấp {userLevel}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            aria-label={`Đóng ${petName}`}
                            className="w-7 h-7 rounded-full hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                        >
                            <FaTimes size={12} />
                        </button>
                    </div>

                    {/* Khung hội thoại cuộn độc lập (không làm cuộn trang ngoài) */}
                    <div
                        ref={chatBodyRef}
                        className="p-3 space-y-2.5 max-h-[340px] overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar"
                    >
                        {messages.map((m, idx) => (
                            <div key={idx} className="space-y-1.5">
                                <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div
                                        className={`max-w-[85%] px-3 py-2 rounded-xl text-xs sm:text-[13px] leading-relaxed ${
                                            m.role === 'user'
                                                ? 'bg-red-600/30 border border-red-500/40 text-white'
                                                : 'bg-white/5 text-gray-200'
                                        }`}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                                {m.picks?.length > 0 && (
                                    <div className="pt-0.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 mb-1 px-0.5">
                                            <FaMagic /> Chọn xem ngay
                                        </p>
                                        <MoviePickCards picks={m.picks} onSelect={() => setIsOpen(false)} />
                                    </div>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold px-1">
                                <FaSpinner className="animate-spin" /> {petName} đang tìm phim đúng gu cho sen...
                            </div>
                        )}
                    </div>

                    {/* Tag tâm trạng nhanh */}
                    <div className="px-3 py-2 border-t border-white/10 flex flex-wrap gap-1.5">
                        {MOOD_CHIPS.map((m) => (
                            <button
                                key={m.key}
                                type="button"
                                disabled={loading}
                                onClick={() => handleAskMood(m.key, m.label, '')}
                                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                                    selectedMood === m.key
                                        ? 'bg-red-600/25 border border-red-500/40 text-white font-bold'
                                        : 'bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>

                    {/* Input chat */}
                    <form onSubmit={handleSubmitCustom} className="p-2.5 border-t border-white/10 flex items-center gap-2">
                        <input
                            type="text"
                            value={customText}
                            onChange={(e) => setCustomText(e.target.value)}
                            placeholder={`Nhắn ${petName} (vd: anime tình cảm chill)...`}
                            maxLength={180}
                            className="flex-1 bg-white/5 border border-white/10 focus:border-white/30 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-400 outline-none"
                        />
                        <button
                            type="submit"
                            disabled={loading || !customText.trim()}
                            aria-label="Gửi yêu cầu gợi ý phim"
                            className="p-2.5 rounded-xl bg-red-600/85 hover:bg-red-600 disabled:opacity-40 text-white text-xs transition cursor-pointer shrink-0"
                        >
                            <FaPaperPlane size={12} />
                        </button>
                    </form>
                </div>
            )}
        />
    );
};

export default MoodGreetingWidget;
