import React, { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser, logout } from '../../services/authService';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import {
    FaChartBar, FaUsers, FaComments, FaSignOutAlt, FaHome,
    FaMagic, FaPlay, FaEye, FaLayerGroup, FaBell, FaBars, FaTimes
} from 'react-icons/fa';
import Logo from '../common/Logo';

const AdminLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  useLockBodyScroll(mobileOpen);

  // Bảo vệ trang Admin
  useEffect(() => {
      if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
          alert('Bạn không có quyền truy cập trang này!');
          navigate('/');
      }
  }, [user, navigate]);

  if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) return null;

  const menuItems = [
      { name: 'Thống kê', path: '/admin', icon: <FaChartBar /> },
      { name: 'Người dùng', path: '/admin/users', icon: <FaUsers /> },
      { name: 'Diễn đàn', path: '/admin/reviews', icon: <FaLayerGroup /> },
      { name: 'Bình luận', path: '/admin/comments', icon: <FaComments /> },
      { name: 'Thông báo', path: '/admin/notifications', icon: <FaBell /> },
      { name: 'Intro & Ending', path: '/admin/intros', icon: <FaMagic /> },
      { name: 'Trình phát', path: '/admin/player', icon: <FaPlay /> },
      { name: 'Lượt xem', path: '/admin/views', icon: <FaEye /> },
  ];

  const goTo = (path) => {
      setMobileOpen(false);
      navigate(path);
  };

  const renderSidebarBody = () => (
      <>
          <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto custom-scrollbar">
              {menuItems.map((item) => (
                  <button
                      key={item.path}
                      onClick={() => goTo(item.path)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition ${
                          location.pathname === item.path
                          ? 'bg-red-600 text-white shadow-lg shadow-red-900/30'
                          : 'text-gray-400 hover:bg-white/5 hover:text-white'
                      }`}
                  >
                      {item.icon} {item.name}
                  </button>
              ))}
          </nav>

          <div className="p-4 border-t border-white/10 shrink-0">
              <button onClick={() => goTo('/')} className="w-full flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-white transition text-sm font-bold mb-1 rounded-xl hover:bg-white/5">
                  <FaHome /> Về trang chủ
              </button>
              <button onClick={() => { setMobileOpen(false); logout(); navigate('/login'); }} className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-red-900/20 rounded-xl transition text-sm font-bold">
                  <FaSignOutAlt /> Đăng xuất
              </button>
          </div>
      </>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans flex flex-col lg:flex-row">
      {/* MOBILE TOP BAR */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-[#111]/95 backdrop-blur-md border-b border-white/10 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
              <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition"
                  aria-label="Mở menu quản trị"
              >
                  <FaBars />
              </button>
              <Logo />
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/30">
                  Admin
              </span>
          </div>
          <button
              type="button"
              onClick={() => navigate('/')}
              className="text-xs font-bold text-gray-300 hover:text-white px-3 py-1.5 rounded-lg bg-white/5 border border-white/10"
          >
              Trang chủ
          </button>
      </header>

      {/* MOBILE DRAWER */}
      {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
              <div className="relative w-68 max-w-[80vw] bg-[#111] border-r border-white/10 h-full flex flex-col z-10 shadow-2xl">
                  <div className="p-4 border-b border-white/10 flex items-center justify-between">
                      <Logo />
                      <button
                          type="button"
                          onClick={() => setMobileOpen(false)}
                          className="p-2 text-gray-400 hover:text-white rounded-lg"
                          aria-label="Đóng menu"
                      >
                          <FaTimes />
                      </button>
                  </div>
                  {renderSidebarBody()}
              </div>
          </div>
      )}

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex w-64 bg-[#111] border-r border-white/10 flex-col fixed inset-y-0 left-0 z-40">
          <div className="p-6 border-b border-white/10 flex justify-center shrink-0">
              <Logo />
          </div>
          {renderSidebarBody()}
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 lg:ml-64 p-4 sm:p-6 lg:p-8 min-w-0">
          <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
