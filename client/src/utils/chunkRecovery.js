const CHUNK_RELOAD_KEY = 'pvh_chunk_reload_at';

export function isChunkLoadError(error) {
    const msg = String(error?.message || error || '');
    return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|text\/html/i.test(msg);
}

export function tryReloadOnceForChunkError() {
    try {
        const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (Date.now() - last > 15000) {
            sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
            window.location.reload();
            return true;
        }
    } catch {
        // Bỏ qua lỗi sessionStorage (chế độ ẩn danh chặn storage)
    }
    return false;
}
