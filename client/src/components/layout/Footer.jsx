import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../common/Logo';
import { FaFacebook, FaTwitter, FaInstagram, FaYoutube } from 'react-icons/fa';

const FEATURED_GENRES = [
  { name: 'Hành Động', slug: 'hanh-dong' },
  { name: 'Hoạt Hình', slug: 'hoat-hinh' },
  { name: 'Kinh Dị', slug: 'kinh-di' },
  { name: 'Lãng Mạn', slug: 'lang-man' },
  { name: 'Hài', slug: 'hai' },
  { name: 'Cổ Trang', slug: 'co-trang' },
  { name: 'Viễn Tưởng', slug: 'khoa-hoc-vien-tuong' },
  { name: 'Tâm Lý', slug: 'tam-ly' },
  { name: 'Học Đường', slug: 'hoc-duong' },
  { name: 'Hình Sự', slug: 'hinh-su' },
  { name: 'Bí Ẩn', slug: 'bi-an' },
  { name: 'Phiêu Lưu', slug: 'phieu-luu' },
];

const Footer = () => {
  return (
    <footer className="relative mt-20 border-t border-white/5 pt-16 pb-8 text-gray-400 text-sm font-sans">
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent -z-10 pointer-events-none" />

      <div className="container mx-auto px-4 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 lg:gap-16 mb-12">
            
            {/* Cột 1: Brand */}
            <div className="space-y-5">
                <div className="scale-90 origin-left opacity-90 hover:opacity-100 transition duration-300">
                    <Logo />
                </div>
                <p className="text-xs leading-6 text-gray-500 text-justify">
                    <span className="text-white font-bold">PhimVietHay</span> - Nền tảng xem phim trực tuyến miễn phí chất lượng cao. Cập nhật liên tục các bộ phim mới nhất, hot nhất thị trường với tốc độ tải trang siêu nhanh.
                </p>
                <div className="flex gap-4 pt-2">
                    <a href="#" className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-blue-600 hover:text-white transition-all duration-300 group"><FaFacebook className="group-hover:scale-110 transition"/></a>
                    <a href="#" className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-sky-500 hover:text-white transition-all duration-300 group"><FaTwitter className="group-hover:scale-110 transition"/></a>
                    <a href="#" className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-pink-600 hover:text-white transition-all duration-300 group"><FaInstagram className="group-hover:scale-110 transition"/></a>
                    <a href="#" className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-[var(--accent)] hover:text-white transition-all duration-300 group"><FaYoutube className="group-hover:scale-110 transition"/></a>
                </div>
            </div>

            {/* Cột 2: Khám phá */}
            <div>
                <h3 className="text-white font-bold uppercase text-xs tracking-widest mb-6 relative inline-block after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-8 after:h-0.5 after:bg-[var(--accent)]">Khám phá</h3>
                <ul className="space-y-3 text-xs font-medium">
                    <li><Link to="/danh-sach/phim-chieu-rap" className="hover:text-[var(--accent)] transition-colors flex items-center gap-2 group"><span className="w-1 h-1 bg-gray-600 rounded-full group-hover:bg-[var(--accent)] transition-colors"></span> Phim chiếu rạp mới</Link></li>
                    <li><Link to="/danh-sach/phim-bo" className="hover:text-[var(--accent)] transition-colors flex items-center gap-2 group"><span className="w-1 h-1 bg-gray-600 rounded-full group-hover:bg-[var(--accent)] transition-colors"></span> Phim bộ độc quyền</Link></li>
                    <li><Link to="/the-loai/hanh-dong" className="hover:text-[var(--accent)] transition-colors flex items-center gap-2 group"><span className="w-1 h-1 bg-gray-600 rounded-full group-hover:bg-[var(--accent)] transition-colors"></span> Phim lẻ hành động</Link></li>
                    <li><Link to="/danh-sach/phim-bo" className="hover:text-[var(--accent)] transition-colors flex items-center gap-2 group"><span className="w-1 h-1 bg-gray-600 rounded-full group-hover:bg-[var(--accent)] transition-colors"></span> TV Shows hấp dẫn</Link></li>
                    <li><Link to="/the-loai/hoat-hinh" className="hover:text-[var(--accent)] transition-colors flex items-center gap-2 group"><span className="w-1 h-1 bg-gray-600 rounded-full group-hover:bg-[var(--accent)] transition-colors"></span> Anime & Hoạt hình</Link></li>
                </ul>
            </div>

            {/* Cột 3: Hỗ trợ */}
            <div>
                <h3 className="text-white font-bold uppercase text-xs tracking-widest mb-6 relative inline-block after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-8 after:h-0.5 after:bg-[var(--accent)]">Hỗ trợ</h3>
                <ul className="space-y-3 text-xs font-medium">
                    <li><Link to="/gioi-thieu" className="hover:text-white transition-colors">Giới thiệu</Link></li>
                    <li><Link to="/dien-dan" className="hover:text-white transition-colors">Cộng đồng đánh giá</Link></li>
                    <li><a href="#" className="hover:text-white transition-colors">Điều khoản sử dụng</a></li>
                    <li><a href="#" className="hover:text-white transition-colors">Chính sách bảo mật</a></li>
                    <li><a href="#" className="hover:text-white transition-colors">Khiếu nại bản quyền</a></li>
                    <li><a href="#" className="hover:text-white transition-colors">Câu hỏi thường gặp</a></li>
                </ul>
            </div>

            {/* Cột 4: Thể loại nổi bật */}
            <div>
                <h3 className="text-white font-bold uppercase text-xs tracking-widest mb-6 relative inline-block after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-8 after:h-0.5 after:bg-[var(--accent)]">Thể loại nổi bật</h3>
                <div className="flex flex-wrap gap-2">
                    {FEATURED_GENRES.map(genre => (
                        <Link
                            key={genre.slug}
                            to={`/the-loai/${genre.slug}`}
                            className="bg-white/5 border border-white/10 px-2.5 py-1 rounded-md text-[11px] font-bold text-gray-300 hover:text-white hover:bg-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-all duration-300"
                        >
                            {genre.name}
                        </Link>
                    ))}
                </div>
            </div>
        </div>

        <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 opacity-60 hover:opacity-100 transition-opacity">
            <p className="text-[10px] text-gray-500">Copyright © 2026 PhimVietHay. All rights reserved.</p>
            <p className="text-center md:text-right text-[10px] md:text-xs leading-5 text-gray-500">
                Nội dung được tổng hợp từ các nguồn công khai. Chúng tôi không lưu trữ bất kỳ tệp bản quyền nào trên máy chủ.
            </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
