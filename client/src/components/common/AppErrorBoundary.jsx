import React from 'react';
import { useRouteError } from 'react-router-dom';
import { isChunkLoadError, tryReloadOnceForChunkError } from '../../utils/chunkRecovery';

export function ErrorFallbackView({ error, onRetry }) {
    const isChunk = isChunkLoadError(error);
    return (
        <div className="min-h-screen bg-[#0a0e17] text-white flex items-center justify-center px-4">
            <div className="max-w-md w-full bg-[#111827]/90 border border-white/10 rounded-2xl p-6 text-center shadow-2xl">
                <h1 className="text-lg font-extrabold text-white mb-2">
                    {isChunk ? 'Trang vừa có bản cập nhật mới' : 'Đã xảy ra sự cố hiển thị'}
                </h1>
                <p className="text-sm text-gray-400 mb-5">
                    {isChunk
                        ? 'Phiên bản mới vừa được phát hành. Vui lòng tải lại trang để cập nhật giao diện mới nhất.'
                        : 'Rất tiếc, trang gặp lỗi ngoài ý muốn. Bạn có thể tải lại trang hoặc quay về trang chủ.'}
                </p>
                <div className="flex items-center justify-center gap-3">
                    <button
                        type="button"
                        onClick={onRetry || (() => window.location.reload())}
                        className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition cursor-pointer"
                    >
                        Tải lại trang
                    </button>
                    <a
                        href="/"
                        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-gray-200 text-sm font-bold transition"
                    >
                        Trang chủ
                    </a>
                </div>
            </div>
        </div>
    );
}

export default class AppErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error) {
        if (isChunkLoadError(error)) {
            tryReloadOnceForChunkError();
        }
    }

    render() {
        if (this.state.hasError) {
            return <ErrorFallbackView error={this.state.error} />;
        }
        return this.props.children;
    }
}

export function RouteErrorElement() {
    const error = useRouteError();
    React.useEffect(() => {
        if (isChunkLoadError(error)) {
            tryReloadOnceForChunkError();
        }
    }, [error]);
    return <ErrorFallbackView error={error} />;
}
