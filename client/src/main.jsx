import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './routes'
// QUAN TRỌNG: Phải import file này để nhận màu nền và Tailwind
import './index.css' 
import { HelmetProvider } from 'react-helmet-async';
import { ThemeProvider } from './context/ThemeContext';
import AppErrorBoundary from './components/common/AppErrorBoundary';
import { tryReloadOnceForChunkError } from './utils/chunkRecovery';

// Tự tải lại 1 lần khi trình duyệt giữ index/bundle cũ sau deploy mới
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  tryReloadOnceForChunkError();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ThemeProvider>
        <HelmetProvider>
            <RouterProvider router={router} />
        </HelmetProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
)
