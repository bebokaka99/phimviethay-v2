const activeRooms = {};

const ALLOWED_REACTIONS = new Set(['❤️', '😂', '😱', '🔥', '😭', '👏']);
const MAX_RECENT_MESSAGES = 30;

const watchPartyHandler = (io, socket) => {
    // 1. GET ROOMS
    socket.on('get_rooms', () => {
        const publicRooms = Object.entries(activeRooms)
            .filter(([, room]) => room.isPublic && !room.deleteTimer)
            .map(([id, room]) => ({
                id,
                roomName: room.roomName,
                movie: room.movie,
                epSlug: room.epSlug,
                viewerCount: room.viewers.length,
            }));
        socket.emit('list_rooms', publicRooms);
    });

    // 2. CREATE ROOM
    socket.on('create_room', ({ roomId, roomName, isPublic, userId }) => {
        if (!roomId) return;
        const cleanName = String(roomName || `Phòng ${roomId}`).trim().slice(0, 60) || `Phòng ${roomId}`;

        // Hủy timer xóa nếu host tạo/vào lại đúng phòng (F5 nhanh)
        if (activeRooms[roomId]) {
            const existing = activeRooms[roomId];
            if (existing.deleteTimer) {
                clearTimeout(existing.deleteTimer);
                existing.deleteTimer = null;
            }
            if (String(existing.ownerId) === String(userId)) {
                existing.hostSocketId = socket.id;
            }
            socket.join(roomId);
            socket.emit('room_created', { roomId });
            return;
        }

        activeRooms[roomId] = {
            roomName: cleanName,
            ownerId: userId,
            hostSocketId: socket.id,
            isPublic: Boolean(isPublic),
            movie: null,
            epSlug: null,
            serverIndex: 0,
            playbackState: { time: 0, isPlaying: false, updatedAt: Date.now() },
            recentMessages: [],
            viewers: [],
            deleteTimer: null,
        };

        socket.join(roomId);
        socket.emit('room_created', { roomId });
        if (isPublic) io.emit('update_room_list');
    });

    // 3. JOIN ROOM
    socket.on('join_room', ({ roomId, userId, userInfo }) => {
        const room = activeRooms[roomId];
        if (!room) {
            socket.emit('error_join', 'Phòng không tồn tại hoặc đã giải tán!');
            return;
        }

        let isHost = false;
        if (room.ownerId && String(room.ownerId) === String(userId)) {
            isHost = true;
            room.hostSocketId = socket.id;
            if (room.deleteTimer) {
                clearTimeout(room.deleteTimer);
                room.deleteTimer = null;
            }
        }

        socket.join(roomId);

        const safeUser = {
            id: userInfo?.id || userId,
            name: userInfo?.name || 'Thành viên',
            username: userInfo?.username || null,
            avatar: userInfo?.avatar || null,
            exp: Number(userInfo?.exp || 0),
            current_frame: userInfo?.current_frame || 'default',
            role: userInfo?.role || 'user',
            isHost,
        };

        const existingIdx = room.viewers.findIndex(
            (v) => String(v.user.id) === String(safeUser.id) || v.socketId === socket.id
        );
        const viewerData = { socketId: socket.id, user: safeUser };
        if (existingIdx !== -1) {
            room.viewers[existingIdx] = viewerData;
        } else {
            room.viewers.push(viewerData);
        }

        // Dự đoán thời gian phát hiện tại của Host nếu phim đang chạy
        let projectedTime = room.playbackState?.time || 0;
        if (room.playbackState?.isPlaying && room.playbackState?.updatedAt) {
            projectedTime += (Date.now() - room.playbackState.updatedAt) / 1000;
        }

        socket.emit('joined_success', {
            isHost,
            roomName: room.roomName,
            isPublic: room.isPublic,
            movie: room.movie,
            epSlug: room.epSlug,
            serverIndex: room.serverIndex,
            playbackState: {
                time: projectedTime,
                isPlaying: Boolean(room.playbackState?.isPlaying),
            },
            recentMessages: room.recentMessages,
        });

        io.in(roomId).emit('update_viewers', room.viewers.map((v) => v.user));
        if (room.isPublic) io.emit('update_room_list');
    });

    // 4. VIDEO ACTION (SYNC CORE)
    socket.on('video_action', (data) => {
        const room = activeRooms[data?.roomId];
        if (!room) return;

        // Chỉ Host được điều khiển (trừ action request_sync của Guest)
        if (data.action !== 'request_sync' && room.hostSocketId !== socket.id) return;

        const now = Date.now();
        switch (data.action) {
            case 'play':
                room.playbackState = {
                    time: Number(data.time) || 0,
                    isPlaying: true,
                    updatedAt: now,
                };
                break;
            case 'pause':
                room.playbackState = {
                    time: Number(data.time) || 0,
                    isPlaying: false,
                    updatedAt: now,
                };
                break;
            case 'seek':
            case 'heartbeat':
            case 'sync_current_state':
                room.playbackState = {
                    time: Number(data.time) || 0,
                    isPlaying: data.isPlaying !== undefined ? Boolean(data.isPlaying) : room.playbackState.isPlaying,
                    updatedAt: now,
                };
                if (data.epSlug) room.epSlug = data.epSlug;
                if (data.serverIndex !== undefined) room.serverIndex = Number(data.serverIndex) || 0;
                break;
            case 'change_movie':
                room.movie = { slug: data.slug, name: data.name, thumb: data.thumb };
                room.epSlug = data.epSlug || null;
                room.serverIndex = Number(data.serverIndex) || 0;
                room.playbackState = { time: 0, isPlaying: false, updatedAt: now };
                if (room.isPublic) io.emit('update_room_list');
                break;
            case 'change_ep':
                room.epSlug = data.epSlug || null;
                if (data.serverIndex !== undefined) room.serverIndex = Number(data.serverIndex) || 0;
                room.playbackState = { time: 0, isPlaying: false, updatedAt: now };
                break;
            case 'change_server':
                room.serverIndex = Number(data.serverIndex) || 0;
                if (data.epSlug) room.epSlug = data.epSlug;
                room.playbackState = { time: 0, isPlaying: false, updatedAt: now };
                break;
            default:
                break;
        }

        socket.to(data.roomId).emit('receive_video_action', data);
    });

    // 5. CHAT
    socket.on('send_message', (data) => {
        const room = activeRooms[data?.roomId];
        if (!room || !data?.text) return;

        const cleanText = String(data.text).trim().slice(0, 500);
        if (!cleanText) return;

        const safeMsg = {
            id: data.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId: data.roomId,
            text: cleanText,
            user: data.user,
            createdAt: Date.now(),
        };

        room.recentMessages.push(safeMsg);
        if (room.recentMessages.length > MAX_RECENT_MESSAGES) {
            room.recentMessages.shift();
        }

        socket.to(data.roomId).emit('receive_message', safeMsg);
    });

    socket.on('delete_message', ({ roomId, messageId }) => {
        const room = activeRooms[roomId];
        if (room && room.hostSocketId === socket.id) {
            room.recentMessages = room.recentMessages.filter((m) => m.id !== messageId);
            io.in(roomId).emit('message_deleted', { messageId });
        }
    });

    // 6. QUICK REACTIONS (THẢ CẢM XÚC NHANH)
    socket.on('send_reaction', ({ roomId, emoji, userName, senderId, id }) => {
        const room = activeRooms[roomId];
        if (!room || !ALLOWED_REACTIONS.has(emoji)) return;
        io.in(roomId).emit('receive_reaction', {
            id: id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            emoji,
            userName: String(userName || 'Thành viên').slice(0, 40),
            senderId: senderId || null,
        });
    });

    // 7. END ROOM
    socket.on('end_room', ({ roomId, userId }) => {
        const room = activeRooms[roomId];
        if (room && String(room.ownerId) === String(userId)) {
            io.in(roomId).emit('room_destroyed', 'Chủ phòng đã giải tán phòng.');
            if (room.deleteTimer) clearTimeout(room.deleteTimer);
            delete activeRooms[roomId];
            io.emit('update_room_list');
            io.in(roomId).socketsLeave(roomId);
        }
    });

    // 8. DISCONNECT & CLEANUP
    socket.on('disconnect', () => {
        for (const [roomId, room] of Object.entries(activeRooms)) {
            const viewerIndex = room.viewers.findIndex((v) => v.socketId === socket.id);

            if (viewerIndex !== -1) {
                room.viewers.splice(viewerIndex, 1);
                io.in(roomId).emit('update_viewers', room.viewers.map((v) => v.user));

                // Nếu Host out -> Chờ 12s để reconnect (F5)
                if (socket.id === room.hostSocketId) {
                    room.deleteTimer = setTimeout(() => {
                        if (activeRooms[roomId]) {
                            io.in(roomId).emit('room_destroyed', 'Chủ phòng đã ngắt kết nối.');
                            io.in(roomId).socketsLeave(roomId);
                            delete activeRooms[roomId];
                            io.emit('update_room_list');
                        }
                    }, 12000);
                } else if (room.viewers.length === 0 && !room.deleteTimer) {
                    // Nếu phòng trống -> chờ 60s tự dọn
                    room.deleteTimer = setTimeout(() => {
                        if (activeRooms[roomId] && activeRooms[roomId].viewers.length === 0) {
                            delete activeRooms[roomId];
                            io.emit('update_room_list');
                        }
                    }, 60000);
                }

                if (room.isPublic && !room.deleteTimer) io.emit('update_room_list');
                break;
            }
        }
    });
};

module.exports = watchPartyHandler;
