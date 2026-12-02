import React, { useState, useEffect, useRef } from 'react';
import PetAvatar from './PetAvatar';

const FLOOR_BOTTOM_PX = 14;
const EDGE_PADDING_PX = 16;

/**
 * Container điều khiển vật lý cho Pet trần (không viền tròn):
 * - Tự đi dạo trái <-> phải dọc mép dưới màn hình và thỉnh thoảng dừng ăn bắp.
 * - Kéo thả tự do bằng chuột/cảm ứng; thả từ trên cao sẽ rơi tự do (gravity) + animation ngã nảy.
 * - Tự căn panel dropdown chat theo vị trí hiện tại để không bị tràn mép màn hình.
 */
const DraggableWalkingPet = ({
    species = 'cat',
    mood = 'idle_popcorn',
    pose = 'front',
    level = 1,
    size = 96,
    canWalk = true,
    pauseWalk = false,
    containedFullscreen = false,
    onPetClick,
    onDropLanded,
    panelOpen = false,
    renderPanel,
    renderBubble,
    petTitle = 'Mọt Meow',
    petAriaLabel = 'Trò chuyện với Mọt Meow',
}) => {
    const [pos, setPos] = useState(() => {
        const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
        return { x: Math.max(EDGE_PADDING_PX, w - size - 24), yLift: 0 };
    });
    const [facing, setFacing] = useState('left');
    const [isWalking, setIsWalking] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isTumbling, setIsTumbling] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    const posRef = useRef(pos);
    const facingRef = useRef(facing);
    const dragStateRef = useRef(null);
    const fallRafRef = useRef(null);
    const tumbleTimerRef = useRef(null);
    const walkEnabled = canWalk && !pauseWalk && !isDragging && !isTumbling && !isHovered && !panelOpen;
    const walkEnabledRef = useRef(walkEnabled);

    useEffect(() => {
        posRef.current = pos;
    }, [pos]);

    useEffect(() => {
        facingRef.current = facing;
    }, [facing]);

    useEffect(() => {
        walkEnabledRef.current = walkEnabled;
    }, [walkEnabled]);

    // Giữ Pet trong khung màn hình khi resize
    useEffect(() => {
        const onResize = () => {
            const maxX = Math.max(EDGE_PADDING_PX, window.innerWidth - size - EDGE_PADDING_PX);
            setPos((prev) => ({
                x: Math.min(maxX, Math.max(EDGE_PADDING_PX, prev.x)),
                yLift: prev.yLift,
            }));
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [size]);

    // Tự đi dạo trái <-> phải dọc mép dưới
    useEffect(() => {
        if (!canWalk) return undefined;

        let rafId = null;
        let activeWalk = false;
        let phaseUntil = Date.now() + 2800; // đứng chào vài giây rồi mới bắt đầu đi
        let lastFrame = performance.now();

        const tick = (nowPerf) => {
            const dt = Math.min(0.05, (nowPerf - lastFrame) / 1000);
            lastFrame = nowPerf;
            const nowMs = Date.now();

            if (!walkEnabledRef.current || posRef.current.yLift > 2) {
                if (activeWalk) {
                    activeWalk = false;
                    setIsWalking(false);
                }
                phaseUntil = nowMs + 2500;
                rafId = requestAnimationFrame(tick);
                return;
            }

            if (nowMs >= phaseUntil) {
                activeWalk = !activeWalk;
                setIsWalking(activeWalk);
                if (activeWalk && Math.random() < 0.35) {
                    const nextDir = facingRef.current === 'left' ? 'right' : 'left';
                    facingRef.current = nextDir;
                    setFacing(nextDir);
                }
                phaseUntil = nowMs + (activeWalk ? 3600 + Math.random() * 3400 : 3800 + Math.random() * 3500);
            }

            if (activeWalk) {
                const maxX = Math.max(EDGE_PADDING_PX, window.innerWidth - size - EDGE_PADDING_PX);
                const speed = 34; // px/s nhẹ nhàng
                const dir = facingRef.current === 'left' ? -1 : 1;
                let nextX = posRef.current.x + dir * speed * dt;

                if (nextX <= EDGE_PADDING_PX) {
                    nextX = EDGE_PADDING_PX;
                    facingRef.current = 'right';
                    setFacing('right');
                } else if (nextX >= maxX) {
                    nextX = maxX;
                    facingRef.current = 'left';
                    setFacing('left');
                }

                posRef.current = { ...posRef.current, x: nextX };
                setPos(posRef.current);
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => {
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [canWalk, size]);

    // Rơi tự do bằng trọng lực + hiệu ứng ngã khi thả từ trên cao
    const startGravityDrop = (peakLift) => {
        if (fallRafRef.current) cancelAnimationFrame(fallRafRef.current);
        let currentLift = posRef.current.yLift;
        let velocityY = 0; // px/s hướng xuống (giảm yLift)
        let lastTime = performance.now();

        const dropStep = (now) => {
            const dt = Math.min(0.04, (now - lastTime) / 1000);
            lastTime = now;

            velocityY += 2200 * dt; // trọng lực rơi tự nhiên
            currentLift = Math.max(0, currentLift - velocityY * dt);

            posRef.current = { ...posRef.current, yLift: currentLift };
            setPos(posRef.current);

            if (currentLift > 0) {
                fallRafRef.current = requestAnimationFrame(dropStep);
            } else {
                fallRafRef.current = null;
                if (peakLift > 42) {
                    setIsTumbling(true);
                    if (tumbleTimerRef.current) clearTimeout(tumbleTimerRef.current);
                    tumbleTimerRef.current = setTimeout(() => setIsTumbling(false), 760);
                    if (onDropLanded) onDropLanded();
                }
            }
        };

        fallRafRef.current = requestAnimationFrame(dropStep);
    };

    useEffect(() => () => {
        if (fallRafRef.current) cancelAnimationFrame(fallRafRef.current);
        if (tumbleTimerRef.current) clearTimeout(tumbleTimerRef.current);
    }, []);

    const handlePointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (fallRafRef.current) {
            cancelAnimationFrame(fallRafRef.current);
            fallRafRef.current = null;
        }
        e.currentTarget.setPointerCapture?.(e.pointerId);
        dragStateRef.current = {
            startClientX: e.clientX,
            startClientY: e.clientY,
            startPosX: posRef.current.x,
            startLift: posRef.current.yLift,
            peakLift: posRef.current.yLift,
            moved: false,
        };
    };

    const handlePointerMove = (e) => {
        const st = dragStateRef.current;
        if (!st) return;

        const dx = e.clientX - st.startClientX;
        const dy = e.clientY - st.startClientY;
        if (!st.moved && Math.hypot(dx, dy) > 6) {
            st.moved = true;
            setIsDragging(true);
            setIsWalking(false);
        }
        if (!st.moved) return;

        const maxX = Math.max(EDGE_PADDING_PX, window.innerWidth - size - EDGE_PADDING_PX);
        const maxLift = Math.max(80, window.innerHeight - size - FLOOR_BOTTOM_PX - 16);
        const nextX = Math.min(maxX, Math.max(EDGE_PADDING_PX, st.startPosX + dx));
        const nextLift = Math.min(maxLift, Math.max(0, st.startLift - dy));
        st.peakLift = Math.max(st.peakLift, nextLift);

        if (dx < -4 && facingRef.current !== 'left') {
            facingRef.current = 'left';
            setFacing('left');
        } else if (dx > 4 && facingRef.current !== 'right') {
            facingRef.current = 'right';
            setFacing('right');
        }

        posRef.current = { x: nextX, yLift: nextLift };
        setPos(posRef.current);
    };

    const handlePointerUp = () => {
        const st = dragStateRef.current;
        if (!st) return;
        dragStateRef.current = null;

        if (!st.moved) {
            if (onPetClick) onPetClick();
            return;
        }

        setIsDragging(false);
        if (posRef.current.yLift > 0) {
            startGravityDrop(st.peakLift);
        }
    };

    const effectiveMood = isDragging
        ? 'dragging'
        : isTumbling
        ? 'tumble'
        : isWalking
        ? 'walking'
        : mood;

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const isRightSide = pos.x + size / 2 >= vw / 2;

    return (
        <div
            className={`${containedFullscreen ? 'absolute' : 'fixed'} z-[80] pointer-events-none select-none`}
            style={{
                left: pos.x,
                bottom: FLOOR_BOTTOM_PX + pos.yLift,
                width: size,
                height: size,
            }}
        >
            {/* Panel Dropdown mở ngay phía trên Pet, tự căn trái/phải không tràn màn hình */}
            {panelOpen && renderPanel && (
                <div
                    className={`absolute bottom-full mb-2.5 pointer-events-auto ${isRightSide ? 'right-0' : 'left-0'}`}
                >
                    {renderPanel()}
                </div>
            )}

            {/* Bong bóng thoại nhỏ (rộng tự nhiên theo nội dung tối đa 1-2 dòng, không bó hẹp theo size pet) */}
            {!panelOpen && !isDragging && renderBubble && (
                <div
                    className={`absolute bottom-full mb-1.5 w-max max-w-[min(320px,calc(100vw-28px))] pointer-events-auto ${isRightSide ? 'right-0' : 'left-0'}`}
                >
                    {renderBubble(isRightSide)}
                </div>
            )}

            {/* Nhân vật Pet trần (không viền tròn) + hỗ trợ kéo thả / bấm */}
            <button
                type="button"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                aria-label={petAriaLabel}
                title={petTitle}
                style={{ touchAction: 'none', width: size, height: size }}
                className="pointer-events-auto relative flex items-center justify-center bg-transparent border-0 p-0 cursor-grab active:cursor-grabbing focus:outline-none transition-transform hover:scale-105"
            >
                <PetAvatar species={species} mood={effectiveMood} pose={pose} level={level} size={size} facing={facing} />
            </button>
        </div>
    );
};

export default DraggableWalkingPet;
