import { useEffect } from 'react';

/**
 * Ngăn cuộn chuột bên trong khung chat làm trôi trang web phía sau
 * (kể cả khi nội dung ngắn hoặc đã cuộn chạm đỉnh/đáy).
 */
export function usePreventScrollBleed(ref, active = true) {
    useEffect(() => {
        const el = ref?.current;
        if (!active || !el) return undefined;

        const onWheel = (e) => {
            const hasOverflow = el.scrollHeight > el.clientHeight + 1;
            if (!hasOverflow) {
                e.preventDefault();
                return;
            }
            const atTop = el.scrollTop <= 0 && e.deltaY < 0;
            const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
            if (atTop || atBottom) {
                e.preventDefault();
            }
            e.stopPropagation();
        };

        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, [ref, active]);
}
