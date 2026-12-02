// server/src/socket/index.js
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const verifyToken = require("../middlewares/authMiddleware");
const watchPartyHandler = require('./watchParty');

const initSocket = (httpServer, allowedOrigins) => {
    const io = new Server(httpServer, {
        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST"],
            credentials: true
        }
    });

    // Xác thực JWT tùy chọn trên Socket handshake (không chặn khách vãng lai,
    // nhưng gắn chặt danh tính thật cho tài khoản đã đăng nhập)
    io.use(async (socket, next) => {
        socket.authUser = null;
        try {
            const rawAuth = socket.handshake.auth?.token || socket.handshake.headers?.authorization || '';
            const token = String(rawAuth).startsWith('Bearer ')
                ? String(rawAuth).slice(7).trim()
                : String(rawAuth).trim();

            if (token && process.env.JWT_SECRET) {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const liveUser = await verifyToken.resolveAuthUser(decoded.id);
                if (liveUser && !verifyToken.isBanned(liveUser)) {
                    socket.authUser = { id: liveUser.id, role: liveUser.role };
                }
            }
        } catch {
            // Token hết hạn hoặc không hợp lệ -> coi như khách (không cho giả danh user DB)
            socket.authUser = null;
        }
        next();
    });

    io.on("connection", (socket) => {
        // Gắn logic Watch Party vào mỗi kết nối mới
        watchPartyHandler(io, socket);
    });

    return io;
};

module.exports = initSocket;