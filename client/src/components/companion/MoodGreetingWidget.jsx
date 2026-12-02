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
    const who = userName ? ` ${userName}` : '';
    if (h >= 22 || h < 5) return `Khuya rồi${who}! Chọn tâm trạng để ${petName} tìm phim cày nhẹ nha.`;
    if (h < 11) return `Chào buổi sáng${who}! Hôm nay bạn muốn ${petName} gợi ý gu gì nè?`;
    if (h < 18) return `Nghỉ tay chút nhé${who}! Hôm nay tâm trạng bạn sao rồi?`;
    return `Tối nay xem gì nào${who}? Chọn tâm trạng bên dưới để ${petName} tìm phim nhé!`;
}

const MoodGreetingWidget = () => {
    const [user, setUser] = useState(() => getCurrentUser());
    const themeApi = useTheme();
    const companion = resolveCompanionConfig(themeApi?.theme);

    const userLevel = calculateLevel(user?.exp || 0).level;
    const userName = user?.fullname || user?.username || '';
    const petName = companion.petName;

    const [isOpen, setIsOpen] = useState(false);
    const [teaser, setTeaser] = useState('');
    const [selectedMood, setSelectedMood] = useState('');
    const [customText, setCustomText] = useState('');
    const [loading, setLoading] = useState(false);
    const [petMood, setPetMood] = useState('greeting');
    const [greeting, setGreeting] = useState('');
    const [picks, setPicks] = useState([]);
    const [aiPowered, setAiPowered] = useState(false);

    const teaserTimerRef = useRef(null);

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
        setGreeting(getInitialGreeting(userName, petName));
        setTeaser(`Tối nay xem gì? Kéo hoặc bấm vào ${petName} nhé!`);
        teaserTimerRef.current = setTimeout(() => setTeaser(''), 7000);
        return () => {
            if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
        };
    }, [user, companion.enabled, userName, petName]);

    const showBriefBubble = (msg, ms = 3200) => {
        setTeaser(msg);
        if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
        teaserTimerRef.current = setTimeout(() => setTeaser(''), ms);
    };

    const handleAskMood = async (moodKey, message = '') => {
        setSelectedMood(moodKey);
        setLoading(true);
        setPetMood('talking');
        try {
            const res = await getMoodRecommendations({
                mood: moodKey,
                message: message.trim(),
                hour: new Date().getHours(),
            });
            setGreeting(res?.greeting || getInitialGreeting(userName, petName));
            setPetMood(res?.petMood || 'excited');
            setPicks(Array.isArray(res?.picks) ? res.picks : []);
            setAiPowered(Boolean(res?.aiPowered));
        } catch {
            setGreeting(`${petName} hơi nghẽn mạng xíu, bạn thử bấm lại nha!`);
            setPetMood('curious_pause');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmitCustom = (e) => {
        e.preventDefault();
        const text = customText.trim();
        if (!text || loading) return;
        setCustomText('');
        handleAskMood(selectedMood || 'surprise', text);
    };

    // Chỉ user đăng nhập và bật thú cưng mới sử dụng được
    if (!user || !companion.enabled) {
        return null;
    }

    return (
        <DraggableWalkingPet
            species={companion.petType}
            mood={isOpen ? 'talking' : petMood}
            pose="front"
            level={userLevel}
            size={104}
            canWalk={true}
            pauseWalk={isOpen}
            panelOpen={isOpen}
            onPetClick={() => { setIsOpen((v) => !v); setTeaser(''); }}
            onDropLanded={() => showBriefBubble(`Á! ${petName} hạ cánh hơi choáng nha~ 💫`, 2800)}
            petAriaLabel={`Mở trợ lý ${petName}`}
            petTitle={`Bấm để trò chuyện hoặc kéo thả ${petName}`}
            renderBubble={() => (
                teaser ? (
                    <div className="bg-[#111]/70 backdrop-blur-2xl border border-white/10 text-white text-xs px-3 py-2 rounded-2xl shadow-2xl flex items-center gap-2 max-w-[230px]">
                        <button
                            type="button"
                            onClick={() => { setIsOpen(true); setTeaser(''); }}
                            className="text-left hover:text-amber-300 transition cursor-pointer font-medium leading-snug"
                        >
                            {teaser}
                        </button>
                        <button
                            type="button"
                            onClick={() => setTeaser('')}
                            aria-label="Đóng lời chào"
                            className="text-gray-400 hover:text-white shrink-0 cursor-pointer"
                        >
                            <FaTimes size={10} />
                        </button>
                    </div>
                ) : null
            )}
            renderPanel={() => (
                <div className="w-[330px] sm:w-[375px] max-w-[calc(100vw-24px)] bg-[#111]/60 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up">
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

                    {/* Body */}
                    <div className="p-3 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
                        <div className="px-3 py-2.5 rounded-xl bg-white/5 text-xs sm:text-sm text-gray-200 leading-relaxed">
                            {loading ? (
                                <span className="inline-flex items-center gap-2 text-amber-300 font-semibold">
                                    <FaSpinner className="animate-spin" /> {petName} đang lựa phim đúng gu cho bạn...
                                </span>
                            ) : (
                                greeting
                            )}
                        </div>

                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5 px-0.5">
                                Tâm trạng hôm nay
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {MOOD_CHIPS.map((m) => (
                                    <button
                                        key={m.key}
                                        type="button"
                                        disabled={loading}
                                        onClick={() => handleAskMood(m.key)}
                                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                            selectedMood === m.key
                                                ? 'bg-red-600/25 border border-red-500/40 text-white font-bold'
                                                : 'bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {picks.length > 0 && (
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 mb-1 px-0.5">
                                    <FaMagic /> Chọn xem ngay
                                </p>
                                <MoviePickCards picks={picks} onSelect={() => setIsOpen(false)} />
                            </div>
                        )}
                    </div>

                    {/* Input */}
                    <form onSubmit={handleSubmitCustom} className="p-2.5 border-t border-white/10 flex items-center gap-2">
                        <input
                            type="text"
                            value={customText}
                            onChange={(e) => setCustomText(e.target.value)}
                            placeholder={`VD: ${petName} ơi tìm phim hành động Hàn...`}
                            maxLength={180}
                            className="flex-1 bg-white/5 border border-white/10 focus:border-white/30 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-400 outline-none"
                        />
                        <button
                            type="submit"
                            disabled={loading || !customText.trim()}
                            aria-label="Gửi yêu cầu gợi ý phim"
                            className="p-2.5 rounded-xl hover:bg-white/10 bg-red-600/80 hover:bg-red-600 disabled:opacity-40 text-white text-xs transition cursor-pointer shrink-0"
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
