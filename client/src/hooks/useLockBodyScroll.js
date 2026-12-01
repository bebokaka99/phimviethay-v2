import { useEffect } from 'react';

let lockCount = 0;
let prevBodyOverflow = '';
let prevHtmlOverflow = '';

/**
 * Khóa cuộn trang nền (body & html) khi Popup/Modal đang mở,
 * đặc biệt ngăn trình duyệt mobile kéo trang nền thay vì kéo nội dung popup.
 */
export function useLockBodyScroll(isLocked) {
    useEffect(() => {
        if (!isLocked) return undefined;

        if (lockCount === 0) {
            prevBodyOverflow = document.body.style.overflow;
            prevHtmlOverflow = document.documentElement.style.overflow;
            document.body.style.overflow = 'hidden';
            document.documentElement.style.overflow = 'hidden';
        }
        lockCount++;

        return () => {
            lockCount = Math.max(0, lockCount - 1);
            if (lockCount === 0) {
                document.body.style.overflow = prevBodyOverflow;
                document.documentElement.style.overflow = prevHtmlOverflow;
            }
        };
    }, [isLocked]);
}
