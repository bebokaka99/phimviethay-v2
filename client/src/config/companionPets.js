export const PET_SPECIES = [
    {
        id: 'cat',
        label: 'Mèo Mướp Vàng',
        defaultName: 'Bé Cam',
        tagline: 'Lém lỉnh, thích ăn bắp rang bơ',
        accent: '#f59e0b',
    },
    {
        id: 'dog',
        label: 'Cún Mực',
        defaultName: 'Bé Mực',
        tagline: 'Trung thành, vẫy đuôi cực nhanh',
        accent: '#64748b',
    },
    {
        id: 'rabbit',
        label: 'Thỏ Trắng',
        defaultName: 'Bé Bông',
        tagline: 'Êm ái, thích phim nhẹ nhàng & anime',
        accent: '#f472b6',
    },
    {
        id: 'panda',
        label: 'Gấu Trúc',
        defaultName: 'Bé Đậu',
        tagline: 'Mũm mĩm, cày phim bộ xuyên đêm',
        accent: '#22c55e',
    },
];

export const PET_DEFAULT_MAP = Object.fromEntries(PET_SPECIES.map((p) => [p.id, p]));

export function sanitizePetNameClient(name, fallback = 'Bé Cam') {
    const cleaned = String(name || '')
        .replace(/[<>"'`\\{}\n\r]/g, '')
        .trim()
        .slice(0, 20);
    return cleaned || fallback;
}

export function resolveCompanionConfig(theme) {
    const raw = theme?.companion || {};
    const species = PET_DEFAULT_MAP[raw.petType] ? raw.petType : 'cat';
    const meta = PET_DEFAULT_MAP[species];
    return {
        enabled: raw.enabled !== false,
        petType: species,
        petName: sanitizePetNameClient(raw.petName, meta.defaultName),
        meta,
    };
}
