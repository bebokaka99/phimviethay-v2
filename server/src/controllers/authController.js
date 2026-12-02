const db = require('../config/database'); 
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ĐĂNG KÝ
exports.register = async (req, res) => {
    try {
        const { username, email, password, fullname } = req.body;

        // Validate cơ bản
        if (!username || !email || !password) {
            return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin!' });
        }

        const cleanUsername = String(username).trim();
        const cleanEmail = String(email).trim().toLowerCase();
        const cleanFullname = fullname !== undefined && fullname !== null ? String(fullname).trim() : cleanUsername;

        if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
            return res.status(400).json({
                message: 'Tên đăng nhập phải từ 3–30 ký tự, chỉ gồm chữ cái, số và dấu _ . -'
            });
        }
        if (cleanEmail.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
            return res.status(400).json({ message: 'Địa chỉ email không hợp lệ!' });
        }
        if (cleanFullname.length > 60) {
            return res.status(400).json({ message: 'Họ tên tối đa 60 ký tự!' });
        }

        const cleanPass = String(password);
        const hasLower = /[a-z]/.test(cleanPass);
        const hasUpper = /[A-Z]/.test(cleanPass);
        const hasNumber = /\d/.test(cleanPass);
        const hasSpecial = /[^a-zA-Z0-9]/.test(cleanPass);
        if (cleanPass.length < 6 || !hasLower || !hasUpper || !hasNumber || !hasSpecial) {
            return res.status(400).json({
                message: 'Mật khẩu phải từ 6 ký tự trở lên và gồm chữ thường, chữ hoa, số và ký tự đặc biệt!'
            });
        }

        const existingUser = await User.checkExist(cleanUsername, cleanEmail);
        if (existingUser) {
            return res.status(400).json({ message: 'Email hoặc Username đã tồn tại!' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(cleanPass, salt);

        // Đăng ký thường (local). Cột auth_type đã bỏ khỏi schema 001
        // (Google auth tạm loại bỏ 23/11/2026) nên không ghi nữa.
        await User.create(cleanUsername, cleanEmail, hashedPassword, cleanFullname || cleanUsername);

        res.status(201).json({ message: 'Đăng ký thành công!' });
    } catch (error) {
        console.error("Register Error:", error);
        res.status(500).json({ message: 'Lỗi đăng ký tài khoản.' });
    }
};

// ĐĂNG NHẬP
exports.login = async (req, res) => {
    try {
        const { email, password, rememberMe } = req.body;

        if (!email || !password || typeof password !== 'string') {
            return res.status(400).json({ message: 'Vui lòng nhập đầy đủ email/tên đăng nhập và mật khẩu!' });
        }

        // 1. Tìm user
        const user = await User.findByCredentials(email);
        if (!user) {
            return res.status(400).json({ message: 'Tài khoản không tồn tại!' });
        }

        // [QUAN TRỌNG] Kiểm tra nếu user đăng ký bằng Google (không có pass)
        // Đây là nguyên nhân gây lỗi 500 trước đó
        if (!user.password) {
            return res.status(400).json({ 
                message: 'Email này đã đăng ký bằng Google. Vui lòng chọn "Đăng nhập bằng Google".' 
            });
        }

        // 2. CHECK BAN
        if (user.banned_until && new Date(user.banned_until) > new Date()) {
             return res.status(403).json({ 
                 message: `Tài khoản bị khóa đến: ${new Date(user.banned_until).toLocaleString('vi-VN')}` 
             });
        }

        // 3. Kiểm tra password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Mật khẩu không đúng!' });
        }

        // 4. Tạo Token
        // Sử dụng process.env.JWT_SECRET để đồng bộ với middleware của bạn
        const token = jwt.sign(
            { id: user.id, role: user.role }, 
            process.env.JWT_SECRET, 
            { expiresIn: rememberMe === false ? '1d' : '30d' }
        );

        // Trả về info (theme đã parse trong User.findByCredentials:
        // object hoặc null — frontend dùng để áp theme ngay sau login,
        // không cần gọi thêm /me).
        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                fullname: user.fullname,
                email: user.email,
                avatar: user.avatar,
                role: user.role,
                banner_url: user.banner_url ?? null,
                is_public: user.is_public ?? 1,
                exp: user.exp ?? 0,
                current_frame: user.current_frame ?? 'default',
                theme: user.theme ?? null
            }
        });
    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ message: 'Lỗi đăng nhập.' });
    }
};

// [MỚI] LẤY THÔNG TIN USER (Dùng cho Google Login)
exports.getMe = async (req, res) => {
    try {
        // req.user.id lấy từ middleware verifyToken
        const user = await User.findById(req.user.id);
        
        if (!user) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng' });
        }

        res.json({
            id: user.id,
            username: user.username,
            fullname: user.fullname,
            email: user.email,
            avatar: user.avatar,
            role: user.role,
            banner_url: user.banner_url ?? null,
            is_public: user.is_public ?? 1,
            exp: user.exp ?? 0,
            current_frame: user.current_frame ?? 'default',
            // Theme đã parse trong User.findById: object hoặc null
            // (null = chưa lưu theme, dùng mặc định).
            theme: user.theme ?? null
        });
    } catch (error) {
        console.error("GetMe Error:", error);
        res.status(500).json({ message: 'Lỗi lấy thông tin người dùng' });
    }
};