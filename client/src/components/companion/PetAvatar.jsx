import React from 'react';

const SPECIES_PALETTES = {
    cat: {
        furMain: '#fbbf24',
        furDark: '#d97706',
        furStroke: '#92400e',
        belly: '#fef3c7',
        innerEar: '#fda4af',
        cheek: '#fb7185',
        nose: '#fb7185',
    },
    dog: {
        furMain: '#27272a',
        furDark: '#18181b',
        furStroke: '#09090b',
        belly: '#f4f4f5',
        tanMark: '#f59e0b',
        innerEar: '#52525b',
        cheek: '#fb7185',
        nose: '#000000',
    },
    rabbit: {
        furMain: '#f8fafc',
        furDark: '#e2e8f0',
        furStroke: '#64748b',
        belly: '#ffffff',
        innerEar: '#f9a8d4',
        cheek: '#f472b6',
        nose: '#f472b6',
    },
    panda: {
        furMain: '#f8fafc',
        furDark: '#1e293b',
        furStroke: '#0f172a',
        belly: '#ffffff',
        patch: '#1e293b',
        innerEar: '#334155',
        cheek: '#fb7185',
        nose: '#0f172a',
    },
};

const SideEars = ({ species, pal }) => {
    if (species === 'dog') {
        return (
            <g>
                <ellipse cx="26" cy="40" rx="8" ry="15" transform="rotate(14 26 40)" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="56" cy="40" rx="8" ry="15" transform="rotate(-14 56 40)" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
            </g>
        );
    }
    if (species === 'rabbit') {
        return (
            <g>
                <ellipse cx="28" cy="18" rx="7" ry="19" transform="rotate(-8 28 18)" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="28" cy="19" rx="3.5" ry="13" transform="rotate(-8 28 19)" fill={pal.innerEar} />
                <ellipse cx="52" cy="18" rx="7" ry="19" transform="rotate(8 52 18)" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="52" cy="19" rx="3.5" ry="13" transform="rotate(8 52 19)" fill={pal.innerEar} />
            </g>
        );
    }
    if (species === 'panda') {
        return (
            <g>
                <circle cx="20" cy="30" r="10" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
                <circle cx="60" cy="30" r="10" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
            </g>
        );
    }
    return (
        <g>
            <path d="M17 42 L13 16 L34 29 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" strokeLinejoin="round" />
            <path d="M19 38 L17 22 L30 30 Z" fill={pal.innerEar} />
            <path d="M62 42 L67 16 L45 29 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" strokeLinejoin="round" />
            <path d="M60 38 L63 22 L49 30 Z" fill={pal.innerEar} />
        </g>
    );
};

const FrontEars = ({ species, pal }) => {
    if (species === 'dog') {
        return (
            <g>
                <ellipse cx="33" cy="46" rx="9" ry="17" transform="rotate(16 33 46)" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="87" cy="46" rx="9" ry="17" transform="rotate(-16 87 46)" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
            </g>
        );
    }
    if (species === 'rabbit') {
        return (
            <g>
                <ellipse cx="44" cy="18" rx="8" ry="20" transform="rotate(-10 44 18)" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="44" cy="19" rx="4" ry="14" transform="rotate(-10 44 19)" fill={pal.innerEar} />
                <ellipse cx="76" cy="18" rx="8" ry="20" transform="rotate(10 76 18)" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="76" cy="19" rx="4" ry="14" transform="rotate(10 76 19)" fill={pal.innerEar} />
            </g>
        );
    }
    if (species === 'panda') {
        return (
            <g>
                <circle cx="35" cy="30" r="11" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
                <circle cx="85" cy="30" r="11" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
            </g>
        );
    }
    return (
        <g>
            <path d="M32 42 L27 15 L50 28 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" strokeLinejoin="round" />
            <path d="M34 38 L31 22 L46 30 Z" fill={pal.innerEar} />
            <path d="M88 42 L93 15 L70 28 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" strokeLinejoin="round" />
            <path d="M86 38 L89 22 L74 30 Z" fill={pal.innerEar} />
        </g>
    );
};

/**
 * Pet 4 chân hỗ trợ 4 loài (cat / dog / rabbit / panda) và 3 dáng chuẩn:
 * - `pose === 'watching'` (`watching_back`): quay lưng lại nhìn lên màn hình phim.
 * - `mood === 'walking'`: đi ngang 4 chân trái <-> phải.
 * - Còn lại (đứng yên, chào, pause, chat, buồn ngủ, kéo thả, ngã): ngồi 4 chân quay mặt về phía user!
 */
const PetAvatar = ({
    species = 'cat',
    mood = 'idle_popcorn',
    pose = 'front', // 'front' | 'watching'
    level = 1,
    size = 96,
    facing = 'left',
    className = '',
}) => {
    const pal = SPECIES_PALETTES[species] || SPECIES_PALETTES.cat;
    const has3DGlasses = level >= 3;
    const hasHeadphones = level >= 8;
    const hasCrown = level >= 15;

    const isWalking = mood === 'walking';
    const isDragging = mood === 'dragging';
    const isTumbling = mood === 'tumble';
    const isSleeping = mood === 'sleepy';
    const isWatchingBack = pose === 'watching' && !isWalking && !isDragging && !isTumbling;

    const bodyAnim = isWalking
        ? 'animate-[pvhCatTrot_0.44s_ease-in-out_infinite]'
        : isDragging
        ? 'animate-[pvhCatDangle_0.48s_ease-in-out_infinite]'
        : isTumbling
        ? 'animate-[pvhCatTumble_0.75s_ease-out_1]'
        : mood === 'excited'
        ? 'animate-[pvhCatHop_0.6s_ease-in-out_infinite]'
        : mood === 'scared'
        ? 'animate-[pvhCatShake_0.35s_ease-in-out_infinite]'
        : isSleeping
        ? 'animate-[pvhCatBreathe_3s_ease-in-out_infinite]'
        : 'animate-[pvhCatIdle_2.8s_ease-in-out_infinite]';

    const sharedStyles = (
        <style>{`
            @keyframes pvhCatIdle { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-2px); } }
            @keyframes pvhCatTrot { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-3px); } }
            @keyframes pvhCatHop { 0%, 100% { transform: translateY(0px) scale(1); } 50% { transform: translateY(-6px) scale(1.03); } }
            @keyframes pvhCatBreathe { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(0.95); } }
            @keyframes pvhCatDangle { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg); } }
            @keyframes pvhCatTumble {
                0% { transform: translateY(-8px) rotate(-20deg) scale(1.05, 0.95); }
                35% { transform: translateY(4px) rotate(16deg) scale(1.16, 0.78); }
                68% { transform: translateY(-3px) rotate(-8deg) scale(0.96, 1.05); }
                100% { transform: translateY(0px) rotate(0deg) scale(1, 1); }
            }
            @keyframes pvhCatShake { 0%, 100% { transform: translateX(0px); } 25% { transform: translateX(-2px); } 75% { transform: translateX(2px); } }
            @keyframes pvhLegDiagA { 0%, 100% { transform: rotate(-18deg) translateY(0px); } 50% { transform: rotate(18deg) translateY(-3px); } }
            @keyframes pvhLegDiagB { 0%, 100% { transform: rotate(18deg) translateY(-3px); } 50% { transform: rotate(-18deg) translateY(0px); } }
            @keyframes pvhLegKick { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(14deg); } }
            @keyframes pvhTailWag { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(11deg); } }
            @keyframes pvhEarNod { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-3deg); } }
            @keyframes pvhZzz { 0% { opacity: 0; transform: translate(0px, 2px) scale(0.75); } 40% { opacity: 1; } 100% { opacity: 0; transform: translate(6px, -14px) scale(1.1); } }
            @keyframes pvhStars { 0% { opacity: 0; transform: rotate(0deg) scale(0.8); } 45% { opacity: 1; } 100% { opacity: 0; transform: rotate(90deg) scale(1.15); } }
        `}</style>
    );

    // 1) DÁNG QUAY LƯNG XEM PHIM (180 độ hướng vào màn hình)
    if (isWatchingBack) {
        return (
            <div
                className={`relative inline-flex items-center justify-center select-none ${className}`}
                style={{ width: size, height: size }}
                aria-hidden="true"
            >
                {sharedStyles}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[62%] h-2.5 rounded-full bg-black/45 blur-[3px] pointer-events-none" />
                <svg viewBox="6 6 108 112" className={`w-full h-full drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)] ${bodyAnim}`}>
                    {/* Hộp bắp bên cạnh lúc xem phim */}
                    <g transform="translate(86, 86)">
                        <polygon points="2,8 22,8 20,25 4,25" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
                        <line x1="9" y1="8" x2="10" y2="25" stroke="#ffffff" strokeWidth="2.5" />
                        <line x1="15" y1="8" x2="14" y2="25" stroke="#ffffff" strokeWidth="2.5" />
                        <circle cx="7" cy="6.5" r="3.8" fill="#fef08a" />
                        <circle cx="12.5" cy="5" r="4.2" fill="#fef9c3" />
                        <circle cx="18" cy="6.5" r="3.8" fill="#fde047" />
                    </g>

                    {/* 2 chân sau ngồi xổm + 2 chân trước chống phía trước (nhìn từ sau) */}
                    <ellipse cx="41" cy="108" rx="9" ry="5.5" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                    <ellipse cx="79" cy="108" rx="9" ry="5.5" fill={pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                    <ellipse cx="48" cy="112" rx="7" ry="4.2" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="1.8" />
                    <ellipse cx="72" cy="112" rx="7" ry="4.2" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="1.8" />

                    {/* Lưng ngồi tròn */}
                    <ellipse cx="60" cy="86" rx="28" ry="25" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />

                    {/* Họa tiết lưng theo từng loài */}
                    {species === 'cat' && (
                        <path d="M51 67 Q60 72 69 67 M49 77 Q60 82 71 77 M52 87 Q60 91 68 87" stroke={pal.furDark} strokeWidth="3" strokeLinecap="round" fill="none" />
                    )}
                    {species === 'dog' && (
                        <ellipse cx="60" cy="84" rx="14" ry="12" fill={pal.furDark} opacity="0.7" />
                    )}
                    {species === 'panda' && (
                        <path d="M35 76 Q60 66 85 76 L82 90 Q60 82 38 90 Z" fill={pal.patch} />
                    )}

                    {/* Đuôi nhìn từ phía sau đang vẫy nhẹ */}
                    <g style={{ transformOrigin: '60px 103px' }} className="animate-[pvhTailWag_1.5s_ease-in-out_infinite]">
                        {species === 'rabbit' ? (
                            <circle cx="60" cy="104" r="9" fill="#ffffff" stroke={pal.furStroke} strokeWidth="2" />
                        ) : species === 'panda' ? (
                            <circle cx="60" cy="104" r="7.5" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
                        ) : (
                            <path d="M60 104 C74 106, 86 92, 82 78 C80 72, 74 75, 76 82 C78 90, 70 98, 60 98 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                        )}
                    </g>

                    {/* Gáy đầu & Tai nhìn từ sau (lắc nhẹ khi xem phim) */}
                    <g style={{ transformOrigin: '60px 55px' }} className="animate-[pvhEarNod_2.6s_ease-in-out_infinite]">
                        <FrontEars species={species} pal={pal} />
                        {hasCrown && (
                            <g transform="translate(44, 10)">
                                <path d="M3 16 L0 3 L10 9 L16 0 L22 9 L32 3 L29 16 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
                            </g>
                        )}
                        {hasHeadphones && (
                            <g>
                                <path d="M27 52 C27 21, 93 21, 93 52" fill="none" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" />
                                <rect x="20" y="45" width="10" height="20" rx="5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                                <rect x="90" y="45" width="10" height="20" rx="5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                            </g>
                        )}
                        <ellipse cx="60" cy="52" rx="31" ry="26" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                        {species === 'cat' && (
                            <path d="M54 31 L54 40 M60 30 L60 41 M66 31 L66 40" stroke={pal.furDark} strokeWidth="2.4" strokeLinecap="round" />
                        )}
                    </g>
                </svg>
            </div>
        );
    }

    // 2) DÁNG ĐI NGANG 4 CHÂN hoặc BỊ NHẤC BỔNG TRÊN KHÔNG
    if (isWalking || isDragging) {
        return (
            <div
                className={`relative inline-flex items-center justify-center select-none ${className}`}
                style={{ width: size, height: size }}
                aria-hidden="true"
            >
                {sharedStyles}
                {!isDragging && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-2.5 rounded-full bg-black/45 blur-[3px] pointer-events-none" />
                )}
                <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ transform: facing === 'right' ? 'scaleX(-1)' : 'scaleX(1)', transition: 'transform 0.25s ease' }}
                >
                    <svg viewBox="4 10 126 104" className={`w-full h-full drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)] ${bodyAnim}`}>
                        {/* Đuôi */}
                        <g style={{ transformOrigin: '96px 76px' }} className="animate-[pvhTailWag_1.4s_ease-in-out_infinite]">
                            {species === 'rabbit' ? (
                                <circle cx="104" cy="76" r="8.5" fill="#ffffff" stroke={pal.furStroke} strokeWidth="2" />
                            ) : species === 'panda' ? (
                                <circle cx="103" cy="76" r="7" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
                            ) : (
                                <path d="M96 76 C118 74, 128 52, 118 38 C113 31, 106 37, 110 44 C115 53, 108 65, 95 68 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                            )}
                        </g>

                        {/* 2 chân xa (chân 1 & 2) */}
                        <g style={{ transformOrigin: '84px 86px' }} className={isWalking ? 'animate-[pvhLegDiagA_0.44s_ease-in-out_infinite]' : 'animate-[pvhLegKick_0.45s_ease-in-out_infinite]'}>
                            <rect x="79" y="84" width="11" height="23" rx="5.5" fill={species === 'panda' ? pal.patch : pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                            <ellipse cx="83.5" cy="106" rx="6.5" ry="4" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.6" />
                        </g>
                        <g style={{ transformOrigin: '48px 86px' }} className={isWalking ? 'animate-[pvhLegDiagB_0.44s_ease-in-out_infinite]' : 'animate-[pvhLegKick_0.45s_0.15s_ease-in-out_infinite]'}>
                            <rect x="43" y="84" width="11" height="23" rx="5.5" fill={species === 'panda' ? pal.patch : pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                            <ellipse cx="47.5" cy="106" rx="6.5" ry="4" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.6" />
                        </g>

                        {/* Thân ngang */}
                        <ellipse cx="72" cy="79" rx="31" ry="19" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                        {species === 'cat' && (
                            <path d="M64 62 Q68 68 65 73 M74 61 Q78 67 75 72 M84 62 Q87 68 84 73" stroke={pal.furDark} strokeWidth="2.4" strokeLinecap="round" fill="none" />
                        )}
                        {species === 'panda' && (
                            <path d="M46 65 Q57 74 52 94 L64 94 Q68 74 60 63 Z" fill={pal.patch} />
                        )}
                        <ellipse cx="70" cy="89" rx="20" ry="8" fill={pal.belly} />

                        {/* 2 chân gần (chân 3 & 4) */}
                        <g style={{ transformOrigin: '92px 86px' }} className={isWalking ? 'animate-[pvhLegDiagB_0.44s_ease-in-out_infinite]' : 'animate-[pvhLegKick_0.45s_0.1s_ease-in-out_infinite]'}>
                            <rect x="87" y="83" width="12" height="24" rx="6" fill={species === 'panda' ? pal.patch : pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                            <ellipse cx="92" cy="106" rx="7" ry="4.2" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.6" />
                        </g>
                        <g style={{ transformOrigin: '58px 84px' }} className={isWalking ? 'animate-[pvhLegDiagA_0.44s_ease-in-out_infinite]' : 'animate-[pvhLegKick_0.45s_0.25s_ease-in-out_infinite]'}>
                            <rect x="52" y="83" width="12" height="24" rx="6" fill={species === 'panda' ? pal.patch : pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                            <ellipse cx="57" cy="106" rx="7" ry="4.2" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.6" />
                        </g>

                        {/* Đầu nhìn 3/4 hướng đi */}
                        <g>
                            <SideEars species={species} pal={pal} />
                            {hasCrown && (
                                <g transform="translate(24, 3)">
                                    <path d="M3 16 L0 3 L10 9 L16 0 L22 9 L32 3 L29 16 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
                                </g>
                            )}
                            {hasHeadphones && (
                                <g>
                                    <path d="M13 50 C13 21, 68 21, 68 50" fill="none" stroke="#22d3ee" strokeWidth="4.5" strokeLinecap="round" />
                                    <rect x="8" y="44" width="9" height="19" rx="4.5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                                    <rect x="63" y="44" width="9" height="19" rx="4.5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                                </g>
                            )}
                            <ellipse cx="40" cy="52" rx="29" ry="25" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                            {species === 'panda' && (
                                <>
                                    <ellipse cx="28" cy="48" rx="8" ry="6.5" transform="rotate(-15 28 48)" fill={pal.patch} />
                                    <ellipse cx="51" cy="48" rx="8" ry="6.5" transform="rotate(15 51 48)" fill={pal.patch} />
                                </>
                            )}
                            {species === 'dog' && (
                                <>
                                    <ellipse cx="27" cy="40" rx="4.5" ry="2.5" fill={pal.tanMark} />
                                    <ellipse cx="52" cy="40" rx="4.5" ry="2.5" fill={pal.tanMark} />
                                </>
                            )}
                            {species === 'cat' && (
                                <path d="M35 29 L35 36 M40 28 L40 37 M45 29 L45 36" stroke={pal.furDark} strokeWidth="2.2" strokeLinecap="round" />
                            )}
                            <ellipse cx="20" cy="57" rx="4.5" ry="2.8" fill={pal.cheek} opacity="0.55" />
                            <ellipse cx="59" cy="57" rx="4.5" ry="2.8" fill={pal.cheek} opacity="0.55" />

                            {isDragging ? (
                                <g>
                                    <circle cx="28" cy="48" r="6" fill="#ffffff" stroke="#111827" strokeWidth="1.8" />
                                    <circle cx="51" cy="48" r="6" fill="#ffffff" stroke="#111827" strokeWidth="1.8" />
                                    <circle cx="28" cy="48" r="2.2" fill="#111827" />
                                    <circle cx="51" cy="48" r="2.2" fill="#111827" />
                                </g>
                            ) : (
                                <g>
                                    <circle cx="28" cy="48" r="4.6" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                                    <circle cx="51" cy="48" r="4.6" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                                    <circle cx="27" cy="47" r="2.2" fill="#111827" />
                                    <circle cx="50" cy="47" r="2.2" fill="#111827" />
                                    <circle cx="26.5" cy="46.2" r="1.5" fill="#ffffff" />
                                    <circle cx="49.5" cy="46.2" r="1.5" fill="#ffffff" />
                                </g>
                            )}

                            {has3DGlasses && (
                                <g opacity="0.9">
                                    <rect x="19" y="41" width="18" height="13" rx="2.5" fill="#ef4444" fillOpacity="0.32" stroke="#f8fafc" strokeWidth="2" />
                                    <rect x="42" y="41" width="18" height="13" rx="2.5" fill="#06b6d4" fillOpacity="0.32" stroke="#f8fafc" strokeWidth="2" />
                                    <line x1="37" y1="47" x2="42" y2="47" stroke="#f8fafc" strokeWidth="2" />
                                </g>
                            )}

                            <polygon points="36.5,54 41.5,54 39,58" fill={pal.nose} />
                            <path d="M33 60 Q36 63.5 39 60 Q42 63.5 45 60" fill="none" stroke={species === 'dog' ? '#e4e4e7' : '#1f2937'} strokeWidth="1.8" strokeLinecap="round" />
                        </g>
                    </svg>
                </div>
            </div>
        );
    }

    // 3) DÁNG NGỒI 4 CHÂN QUAY MẶT VỀ PHÍA NGƯỜI DÙNG (Đứng yên, Chào, Pause, Chat, Ngủ, Ngã)
    return (
        <div
            className={`relative inline-flex items-center justify-center select-none ${className}`}
            style={{ width: size, height: size }}
            aria-hidden="true"
        >
            {sharedStyles}
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[68%] h-2.5 rounded-full bg-black/45 blur-[3px] pointer-events-none" />
            <svg viewBox="6 6 108 114" className={`w-full h-full drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)] ${bodyAnim}`}>
                {/* Đuôi vẫy nhẹ lệch ra một bên phía sau */}
                <g style={{ transformOrigin: '80px 96px' }} className="animate-[pvhTailWag_1.6s_ease-in-out_infinite]">
                    {species === 'rabbit' ? (
                        <circle cx="91" cy="96" r="7.5" fill="#ffffff" stroke={pal.furStroke} strokeWidth="2" />
                    ) : species === 'panda' ? (
                        <circle cx="90" cy="96" r="6.5" fill={pal.patch} stroke={pal.furStroke} strokeWidth="2" />
                    ) : (
                        <path d="M82 98 C102 98, 112 80, 104 68 C100 62, 93 66, 97 73 C101 81, 95 90, 82 92 Z" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                    )}
                </g>

                {/* 2 CHÂN SAU gập gọn ở hai bên hông (ngồi xổm đúng dáng thú cưng) */}
                <ellipse cx="34" cy="101" rx="11" ry="13" fill={species === 'panda' ? pal.patch : pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="86" cy="101" rx="11" ry="13" fill={species === 'panda' ? pal.patch : pal.furDark} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="31" cy="112" rx="8.5" ry="5" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.8" />
                <ellipse cx="89" cy="112" rx="8.5" ry="5" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.8" />

                {/* Thân ngồi bầu bĩnh */}
                <ellipse cx="60" cy="91" rx="26" ry="22" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                <ellipse cx="60" cy="93" rx="15" ry="14" fill={pal.belly} />
                {species === 'panda' && (
                    <path d="M36 80 Q60 72 84 80 L82 90 Q60 82 38 90 Z" fill={pal.patch} />
                )}

                {/* 2 CHÂN TRƯỚC chống thẳng phía trước (đủ 4 chân rõ ràng!) */}
                <g>
                    <rect x="44" y="88" width="11" height="25" rx="5.5" fill={species === 'panda' ? pal.patch : pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                    <ellipse cx="49.5" cy="113" rx="7" ry="4.5" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.8" />

                    <rect x="65" y="88" width="11" height="25" rx="5.5" fill={species === 'panda' ? pal.patch : pal.furMain} stroke={pal.furStroke} strokeWidth="2" />
                    <ellipse cx="70.5" cy="113" rx="7" ry="4.5" fill={species === 'dog' ? pal.tanMark : pal.belly} stroke={pal.furStroke} strokeWidth="1.8" />
                </g>

                {/* Đầu quay thẳng về phía người dùng */}
                <g transform={mood === 'curious_pause' ? 'rotate(-7 60 52)' : undefined}>
                    <FrontEars species={species} pal={pal} />

                    {hasCrown && (
                        <g transform="translate(44, 3)">
                            <path d="M3 16 L0 3 L10 9 L16 0 L22 9 L32 3 L29 16 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
                        </g>
                    )}

                    {hasHeadphones && (
                        <g>
                            <path d="M24 53 C24 21, 96 21, 96 53" fill="none" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" />
                            <rect x="17" y="45" width="10" height="21" rx="5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                            <rect x="93" y="45" width="10" height="21" rx="5" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.2" />
                        </g>
                    )}

                    <ellipse cx="60" cy="52" rx="34" ry="28" fill={pal.furMain} stroke={pal.furStroke} strokeWidth="2" />

                    {species === 'panda' && (
                        <>
                            <ellipse cx="44" cy="49" rx="9" ry="7" transform="rotate(-16 44 49)" fill={pal.patch} />
                            <ellipse cx="76" cy="49" rx="9" ry="7" transform="rotate(16 76 49)" fill={pal.patch} />
                        </>
                    )}
                    {species === 'dog' && (
                        <>
                            <ellipse cx="44" cy="40" rx="5" ry="2.6" fill={pal.tanMark} />
                            <ellipse cx="76" cy="40" rx="5" ry="2.6" fill={pal.tanMark} />
                        </>
                    )}
                    {species === 'cat' && (
                        <path d="M54 26 L54 34 M60 25 L60 35 M66 26 L66 34" stroke={pal.furDark} strokeWidth="2.4" strokeLinecap="round" />
                    )}

                    <ellipse cx="36" cy="58" rx="5.5" ry="3.2" fill={pal.cheek} opacity="0.55" />
                    <ellipse cx="84" cy="58" rx="5.5" ry="3.2" fill={pal.cheek} opacity="0.55" />

                    {/* Mắt theo cảm xúc */}
                    {isSleeping ? (
                        <g stroke={species === 'dog' ? '#e4e4e7' : '#1f2937'} strokeWidth="2.8" strokeLinecap="round" fill="none">
                            <path d="M39 50 Q45 55 51 50" />
                            <path d="M69 50 Q75 55 81 50" />
                        </g>
                    ) : isTumbling ? (
                        <g stroke={species === 'dog' ? '#e4e4e7' : '#1f2937'} strokeWidth="2.6" strokeLinecap="round" fill="none">
                            <path d="M40 45 L50 53 M50 45 L40 53" />
                            <path d="M70 45 L80 53 M80 45 L70 53" />
                        </g>
                    ) : mood === 'excited' ? (
                        <g>
                            <circle cx="45" cy="49" r="5.8" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                            <circle cx="75" cy="49" r="5.8" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                            <circle cx="45" cy="49" r="3" fill="#111827" />
                            <circle cx="75" cy="49" r="3" fill="#111827" />
                            <circle cx="43.5" cy="47.2" r="2" fill="#ffffff" />
                            <circle cx="73.5" cy="47.2" r="2" fill="#ffffff" />
                            <circle cx="47.5" cy="51.5" r="1.2" fill="#fde047" />
                            <circle cx="77.5" cy="51.5" r="1.2" fill="#fde047" />
                        </g>
                    ) : mood === 'scared' ? (
                        <g>
                            <circle cx="45" cy="49" r="7" fill="#ffffff" stroke="#111827" strokeWidth="1.8" />
                            <circle cx="75" cy="49" r="7" fill="#ffffff" stroke="#111827" strokeWidth="1.8" />
                            <circle cx="45" cy="49" r="2.5" fill="#111827" />
                            <circle cx="75" cy="49" r="2.5" fill="#111827" />
                            <path d="M89 37 Q93 43 89 47 Q85 43 89 37 Z" fill="#38bdf8" />
                        </g>
                    ) : (
                        <g>
                            <circle cx="45" cy="49" r="5.2" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                            <circle cx="75" cy="49" r="5.2" fill={species === 'panda' ? '#ffffff' : '#111827'} />
                            <circle cx="45" cy="49" r="2.8" fill="#111827" />
                            <circle cx="75" cy="49" r="2.8" fill="#111827" />
                            <circle cx="43.5" cy="47.5" r="1.8" fill="#ffffff" />
                            <circle cx="73.5" cy="47.5" r="1.8" fill="#ffffff" />
                            {mood === 'sad' && (
                                <>
                                    <ellipse cx="43" cy="57" rx="2" ry="3.2" fill="#60a5fa" />
                                    <ellipse cx="77" cy="57" rx="2" ry="3.2" fill="#60a5fa" />
                                </>
                            )}
                        </g>
                    )}

                    {has3DGlasses && !isSleeping && !isTumbling && (
                        <g opacity="0.9">
                            <rect x="34" y="42" width="22" height="14" rx="3" fill="#ef4444" fillOpacity="0.32" stroke="#f8fafc" strokeWidth="2.2" />
                            <rect x="64" y="42" width="22" height="14" rx="3" fill="#06b6d4" fillOpacity="0.32" stroke="#f8fafc" strokeWidth="2.2" />
                            <line x1="56" y1="49" x2="64" y2="49" stroke="#f8fafc" strokeWidth="2.2" />
                        </g>
                    )}

                    <polygon points="57,56 63,56 60,60" fill={pal.nose} />
                    {mood === 'talking' || mood === 'excited' ? (
                        <ellipse cx="60" cy="65" rx="4.2" ry="3.6" fill="#9f1239" />
                    ) : mood === 'sad' || mood === 'scared' || isTumbling ? (
                        <path d="M54 66 Q60 61 66 66" fill="none" stroke={species === 'dog' ? '#e4e4e7' : '#1f2937'} strokeWidth="2" strokeLinecap="round" />
                    ) : (
                        <path d="M53 62 Q56.5 65.5 60 62 Q63.5 65.5 67 62" fill="none" stroke={species === 'dog' ? '#e4e4e7' : '#1f2937'} strokeWidth="2" strokeLinecap="round" />
                    )}

                    {(species === 'cat' || species === 'rabbit') && (
                        <g stroke={pal.furStroke} strokeWidth="1.4" strokeLinecap="round" opacity="0.6">
                            <line x1="21" y1="53" x2="32" y2="55" />
                            <line x1="21" y1="58" x2="32" y2="58" />
                            <line x1="88" y1="55" x2="99" y2="53" />
                            <line x1="88" y1="58" x2="99" y2="58" />
                        </g>
                    )}
                </g>

                {/* Hộp bắp nhỏ đặt cạnh chân trước lúc ngồi rảnh */}
                {!isSleeping && !isTumbling && (
                    <g transform="translate(8, 92)">
                        <polygon points="2,7 19,7 17,21 4,21" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.3" />
                        <line x1="8" y1="7" x2="9" y2="21" stroke="#ffffff" strokeWidth="2.2" />
                        <line x1="13" y1="7" x2="12" y2="21" stroke="#ffffff" strokeWidth="2.2" />
                        <circle cx="6.5" cy="5.5" r="3.2" fill="#fef08a" />
                        <circle cx="10.5" cy="4.5" r="3.6" fill="#fef9c3" />
                        <circle cx="15" cy="5.5" r="3.2" fill="#fde047" />
                    </g>
                )}
            </svg>

            {isSleeping && (
                <span className="absolute -top-1 right-1 text-xs font-black text-sky-300 animate-[pvhZzz_2s_ease-in-out_infinite] pointer-events-none">
                    Zzz
                </span>
            )}
            {isTumbling && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm text-amber-300 font-black animate-[pvhStars_0.75s_ease-out_infinite] pointer-events-none">
                    ✦ ✦
                </span>
            )}
            {mood === 'curious_pause' && (
                <span className="absolute top-0 right-1 w-5 h-5 rounded-full bg-amber-400 text-black text-xs font-black flex items-center justify-center shadow pointer-events-none">
                    ?
                </span>
            )}
        </div>
    );
};

export default PetAvatar;
