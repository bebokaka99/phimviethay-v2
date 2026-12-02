import React, { useState, useEffect } from 'react';
import { FaCheckCircle, FaPaw, FaSpinner, FaUndo } from 'react-icons/fa';
import PetAvatar from './PetAvatar';
import { PET_SPECIES, PET_DEFAULT_MAP, resolveCompanionConfig, sanitizePetNameClient } from '../../config/companionPets';
import { calculateLevel } from '../../utils/levelUtils';

const CompanionSettingsSection = ({ theme, setTheme, user, onSave, onError }) => {
    const userLevel = calculateLevel(user?.exp || 0).level;
    const saved = resolveCompanionConfig(theme);

    const [enabled, setEnabled] = useState(saved.enabled);
    const [petType, setPetType] = useState(saved.petType);
    const [petName, setPetName] = useState(saved.petName);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const next = resolveCompanionConfig(theme);
        setEnabled(next.enabled);
        setPetType(next.petType);
        setPetName(next.petName);
    }, [theme]);

    const handleSelectSpecies = (id) => {
        const prevDefault = PET_DEFAULT_MAP[petType]?.defaultName;
        const nextDefault = PET_DEFAULT_MAP[id]?.defaultName || 'Bé Cam';
        setPetType(id);
        if (!petName.trim() || petName.trim() === prevDefault) {
            setPetName(nextDefault);
        }
    };

    const handleToggleEnabled = async () => {
        const nextEnabled = !enabled;
        setEnabled(nextEnabled);
        setSaving(true);
        try {
            const cleanName = sanitizePetNameClient(petName, PET_DEFAULT_MAP[petType]?.defaultName);
            await setTheme(
                { companion: { enabled: nextEnabled, petType, petName: cleanName } },
                { immediate: true }
            );
            onSave?.(nextEnabled ? `Đã bật ${cleanName} đồng hành cùng sen!` : 'Đã tạm tắt thú cưng xem phim.');
        } catch (err) {
            setEnabled(!nextEnabled);
            onError?.(err?.response?.data?.message || 'Không thể lưu trạng thái thú cưng.');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveConfig = async (e) => {
        e.preventDefault();
        const fallbackName = PET_DEFAULT_MAP[petType]?.defaultName || 'Bé Cam';
        const cleanName = sanitizePetNameClient(petName, fallbackName);
        setPetName(cleanName);
        setSaving(true);
        try {
            await setTheme(
                { companion: { enabled, petType, petName: cleanName } },
                { immediate: true }
            );
            onSave?.(`Đã lưu thú cưng "${cleanName}" theo tài khoản!`);
        } catch (err) {
            onError?.(err?.response?.data?.message || 'Không thể lưu cài đặt thú cưng.');
        } finally {
            setSaving(false);
        }
    };

    const activeSpeciesMeta = PET_DEFAULT_MAP[petType] || PET_SPECIES[0];
    const hasChanges =
        enabled !== saved.enabled ||
        petType !== saved.petType ||
        sanitizePetNameClient(petName, activeSpeciesMeta.defaultName) !== saved.petName;

    return (
        <div className="bg-[#0f1624]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-5 md:p-6 space-y-6">
            {/* Bật / Tắt */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div>
                    <h3 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
                        <FaPaw className="text-amber-400" /> Trạng thái Thú Cưng AI
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                        Chỉ tài khoản đăng nhập mới sử dụng được. Khi tắt, thú cưng sẽ ẩn khỏi Trang chủ & Trang xem phim.
                    </p>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label="Bật hoặc tắt thú cưng xem phim"
                    disabled={saving}
                    onClick={handleToggleEnabled}
                    className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                        enabled
                            ? 'bg-emerald-500/80 border-emerald-400'
                            : 'bg-white/10 border-white/20'
                    }`}
                >
                    <span
                        className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                            enabled ? 'translate-x-9' : 'translate-x-1'
                        }`}
                    />
                </button>
            </div>

            {/* Chọn loài + Live Preview 2 tư thế */}
            <div className={`grid grid-cols-1 lg:grid-cols-12 gap-6 transition-opacity ${enabled ? 'opacity-100' : 'opacity-50'}`}>
                <div className="lg:col-span-7 space-y-4">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">
                            Chọn thú cưng đồng hành
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {PET_SPECIES.map((sp) => {
                                const selected = petType === sp.id;
                                return (
                                    <button
                                        key={sp.id}
                                        type="button"
                                        onClick={() => handleSelectSpecies(sp.id)}
                                        className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                                            selected
                                                ? 'bg-red-600/20 border-red-500 text-white shadow-lg'
                                                : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        <PetAvatar species={sp.id} pose="front" mood="idle_popcorn" level={userLevel} size={58} />
                                        <span className="text-xs font-bold">{sp.defaultName}</span>
                                        <span className="text-[10px] text-gray-400 leading-tight">{sp.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <form onSubmit={handleSaveConfig} className="space-y-3 pt-1">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="companion-pet-name" className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                    Đặt tên riêng cho thú cưng
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setPetName(activeSpeciesMeta.defaultName)}
                                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer font-semibold"
                                >
                                    <FaUndo size={10} /> Dùng tên mặc định ({activeSpeciesMeta.defaultName})
                                </button>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <input
                                    id="companion-pet-name"
                                    type="text"
                                    value={petName}
                                    onChange={(e) => setPetName(e.target.value)}
                                    maxLength={20}
                                    placeholder={`VD: ${activeSpeciesMeta.defaultName}, Xoài, Mít...`}
                                    className="flex-1 bg-black/40 border border-white/15 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={saving || !hasChanges}
                                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shrink-0"
                                >
                                    {saving ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                    Lưu thú cưng
                                </button>
                            </div>
                            <p className="text-[11px] text-gray-500 mt-1.5">
                                Tối đa 20 ký tự. AI sẽ tự xưng bằng tên bạn đặt khi trò chuyện & gợi ý phim.
                            </p>
                        </div>
                    </form>
                </div>

                {/* Hộp xem trước 2 tư thế */}
                <div className="lg:col-span-5 bg-black/35 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-white">Xem trước: {sanitizePetNameClient(petName, activeSpeciesMeta.defaultName)}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 font-semibold">
                            ⚡ Cấp {userLevel}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 my-auto py-2">
                        <div className="bg-white/5 rounded-xl p-3 flex flex-col items-center text-center border border-white/5">
                            <PetAvatar species={petType} pose="front" mood="idle_popcorn" level={userLevel} size={84} />
                            <span className="text-[11px] font-bold text-gray-200 mt-1">Lúc rảnh / Pause</span>
                            <span className="text-[10px] text-gray-400">Ngồi 4 chân quay mặt</span>
                        </div>
                        <div className="bg-white/5 rounded-xl p-3 flex flex-col items-center text-center border border-white/5">
                            <PetAvatar species={petType} pose="watching" mood="idle_popcorn" level={userLevel} size={84} />
                            <span className="text-[11px] font-bold text-gray-200 mt-1">Lúc phim chạy</span>
                            <span className="text-[10px] text-gray-400">Quay lưng hướng màn hình</span>
                        </div>
                    </div>
                    <p className="text-[11px] text-gray-400 text-center">
                        Phụ kiện mở khóa theo cấp độ: Kính 3D (Lv 3), Tai nghe (Lv 8), Vương miện (Lv 15).
                    </p>
                </div>
            </div>
        </div>
    );
};

export default CompanionSettingsSection;
