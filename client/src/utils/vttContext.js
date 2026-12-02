function parseVttTime(raw) {
    const clean = String(raw || '').trim().replace(',', '.');
    const parts = clean.split(':');
    if (parts.length === 3) {
        return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
    }
    if (parts.length === 2) {
        return Number(parts[0]) * 60 + Number(parts[1]);
    }
    return 0;
}

export function parseVttCues(vttText) {
    if (!vttText || typeof vttText !== 'string') return [];
    const lines = vttText.replace(/\r/g, '').split('\n');
    const cues = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i].trim();
        if (line.includes('-->')) {
            const [startRaw, endRaw] = line.split('-->').map((s) => s.trim().split(/\s+/)[0]);
            const start = parseVttTime(startRaw);
            const end = parseVttTime(endRaw);
            const textLines = [];
            i += 1;
            while (i < lines.length && lines[i].trim() !== '') {
                const stripped = lines[i].replace(/<[^>]+>/g, '').trim();
                if (stripped) textLines.push(stripped);
                i += 1;
            }
            const text = textLines.join(' ').trim();
            if (text && Number.isFinite(start)) {
                cues.push({ start, end: Number.isFinite(end) ? end : start + 3, text });
            }
        }
        i += 1;
    }

    return cues;
}

export function getRecentSubtitleContext(cues, currentTimeSeconds, windowSeconds = 180, maxLines = 18) {
    if (!Array.isArray(cues) || cues.length === 0) return '';
    const nowSec = Math.max(0, Number(currentTimeSeconds) || 0);
    const minSec = Math.max(0, nowSec - windowSeconds);
    const slice = cues
        .filter((c) => c.start <= nowSec && c.end >= minSec)
        .slice(-maxLines)
        .map((c) => c.text);
    return slice.join('\n');
}

export function inferEmotionFromCueText(text) {
    if (!text) return null;
    const t = text.toLowerCase();
    if (/cẩn thận|chạy đi|nguy hiểm|ma |quái|giết|súng|chết|la hét|kinh khủng/.test(t)) {
        return 'scared';
    }
    if (/xin lỗi|tạm biệt|khóc|nhớ |đau lòng|mất rồi|buồn|hối hận/.test(t)) {
        return 'sad';
    }
    if (/haha|hihi|buồn cười|tuyệt vời|thắng rồi|xuất sắc|quá đỉnh|!!/.test(t)) {
        return 'excited';
    }
    return null;
}
