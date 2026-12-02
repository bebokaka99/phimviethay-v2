const DEFAULT_MODELS = [
    process.env.GEMINI_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.5-flash',
    'gemini-flash-latest',
].filter(Boolean);

const GEMINI_TIMEOUT_MS = 12000;

function extractCandidateText(data) {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return '';
    return parts.map((p) => p?.text || '').join('').trim();
}

function tryParseJson(text) {
    if (!text) return null;
    const cleaned = text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
    try {
        return JSON.parse(cleaned);
    } catch {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) return null;
        try {
            return JSON.parse(match[0]);
        } catch {
            return null;
        }
    }
}

async function generateGeminiJson({ systemPrompt, userPrompt, temperature = 0.7, maxOutputTokens = 450 }) {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
        return { ok: false, reason: 'missing_key', data: null };
    }

    for (const model of DEFAULT_MODELS) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
        try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey,
                },
                signal: controller.signal,
                body: JSON.stringify({
                    ...(systemPrompt
                        ? { systemInstruction: { parts: [{ text: systemPrompt }] } }
                        : {}),
                    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                    generationConfig: {
                        temperature,
                        maxOutputTokens,
                        responseMimeType: 'application/json',
                    },
                }),
            });

            if (response.status === 404 || response.status === 503 || response.status === 429) {
                continue;
            }

            if (!response.ok) {
                const errText = await response.text().catch(() => '');
                console.warn(`⚠️ [AI] ${model} HTTP ${response.status}: ${errText.slice(0, 180)}`);
                continue;
            }

            const payload = await response.json();
            const rawText = extractCandidateText(payload);
            const parsed = tryParseJson(rawText);
            if (parsed) {
                return { ok: true, model, data: parsed };
            }
        } catch (err) {
            if (err?.name !== 'AbortError') {
                console.warn(`⚠️ [AI] ${model} error:`, err?.message || err);
            }
        } finally {
            clearTimeout(timer);
        }
    }

    return { ok: false, reason: 'model_failed', data: null };
}

module.exports = { generateGeminiJson };
