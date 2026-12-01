const db = require('../config/database');

// Đồng bộ với client/src/utils/levelUtils.js
const LEVEL_MILESTONES = [
    { level: 1, exp: 0, title: 'Tân thủ điện ảnh' },
    { level: 2, exp: 50, title: 'Khán giả thân quen' },
    { level: 3, exp: 120, title: 'Mọt phim tập sự' },
    { level: 4, exp: 200, title: 'Mọt phim chuyên cần' },
    { level: 5, exp: 320, title: 'Thợ săn bom tấn' },
    { level: 6, exp: 450, title: 'Khán giả tinh hoa' },
    { level: 7, exp: 600, title: 'Nhà phê bình nhí' },
    { level: 8, exp: 800, title: 'Chuyên gia điện ảnh' },
    { level: 10, exp: 1200, title: 'Bậc thầy rạp phim' },
    { level: 12, exp: 1800, title: 'Tín đồ Cyberpunk' },
    { level: 15, exp: 2600, title: 'Đạo diễn danh dự' },
    { level: 20, exp: 4000, title: 'Huyền thoại rạp phim' },
];

const AVATAR_FRAMES = [
    { id: 'default', name: 'Mặc định', minLevel: 1 },
    { id: 'bronze', name: 'Đồng Cổ Điển', minLevel: 1 },
    { id: 'silver', name: 'Bạc Ánh Trăng', minLevel: 3 },
    { id: 'gold', name: 'Vàng Hoàng Gia', minLevel: 5 },
    { id: 'emerald', name: 'Ngọc Lục Bảo', minLevel: 8 },
    { id: 'cyberpunk', name: 'Neon Cyberpunk', minLevel: 12 },
    { id: 'legend', name: 'Rồng Lửa Huyền Thoại', minLevel: 20 },
];

function calculateLevel(exp = 0) {
    const safeExp = Math.max(0, Number(exp) || 0);
    let current = LEVEL_MILESTONES[0];
    for (let i = 0; i < LEVEL_MILESTONES.length; i++) {
        if (safeExp >= LEVEL_MILESTONES[i].exp) {
            current = LEVEL_MILESTONES[i];
        } else {
            break;
        }
    }
    return current;
}

/**
 * Cộng EXP cho user và tự động tạo thông báo nếu thăng cấp / mở khóa khung avatar mới.
 */
async function awardExpAndNotify(userId, deltaExp, NotificationModel) {
    const amount = Number(deltaExp) || 0;
    if (!userId || amount <= 0) return;

    try {
        const [rows] = await db.execute('SELECT exp FROM users WHERE id = ?', [userId]);
        if (rows.length === 0) return;

        const oldExp = Number(rows[0].exp || 0);
        const newExp = oldExp + amount;
        await db.execute('UPDATE users SET exp = ? WHERE id = ?', [newExp, userId]);

        const oldLvl = calculateLevel(oldExp);
        const newLvl = calculateLevel(newExp);
        if (newLvl.level > oldLvl.level && NotificationModel) {
            const unlockedFrames = AVATAR_FRAMES.filter(
                (f) => f.minLevel > oldLvl.level && f.minLevel <= newLvl.level
            );
            const frameNote = unlockedFrames.length > 0
                ? ` và mở khóa khung «${unlockedFrames.map((f) => f.name).join(', ')}»`
                : '';

            await NotificationModel.create({
                userId,
                type: 'level_up',
                title: `Chúc mừng lên Cấp ${newLvl.level}!`,
                message: `Bạn vừa đạt danh hiệu «${newLvl.title}» (${newExp} EXP)${frameNote}.`,
                link: '/ho-so',
                dedupeKey: `level_up:${newLvl.level}`,
                meta: { level: newLvl.level, title: newLvl.title, exp: newExp },
            });
        }
        return { oldExp, newExp, oldLevel: oldLvl.level, newLevel: newLvl.level };
    } catch (err) {
        console.error('awardExpAndNotify error:', err.message);
        return null;
    }
}

module.exports = { LEVEL_MILESTONES, AVATAR_FRAMES, calculateLevel, awardExpAndNotify };
