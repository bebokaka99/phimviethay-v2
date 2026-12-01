import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import ScrollToTopBtn from '../common/ScrollToTopBtn';

const MainLayout = () => {
  const { pathname } = useLocation();
  const isForum = pathname === '/dien-dan';

  return (
    // QUAN TRỌNG: bg-transparent để lộ nền Gradient đỏ của body ra
    <div className="flex flex-col min-h-screen bg-transparent text-white font-sans selection:bg-[var(--accent)] selection:text-white">
      <Header />
      
      <main className="flex-1 w-full">
          <Outlet /> 
      </main>

      <div className={isForum ? 'lg:hidden' : ''}>
        <Footer />
      </div>
      <ScrollToTopBtn />
    </div>
  );
};

export default MainLayout;