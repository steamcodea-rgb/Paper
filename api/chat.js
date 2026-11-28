// Vercel Node.js Function: NVIDIA primary, Nox retained as optional provider.
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
const NOX_URL = 'https://nox.bmg-inc.web.id/api/v1/ai/chatgpt';

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return send(res, 400, { error: 'Invalid JSON body' }); }
  }
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) return send(res, 400, { error: 'اكتب رسالة أولاً.' });
  if (message.length > 60000) return send(res, 413, { error: 'النص أطول من الحد المسموح.' });

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : undefined;

  // NVIDIA is the primary provider. Its key is read only from server environment variables.
  if (process.env.NVIDIA_API_KEY) {
    try {
      const upstream = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + process.env.NVIDIA_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          model: NVIDIA_MODEL,
          messages: [{ role: 'user', content: message }],
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 8192,
          stream: false
        }),
        signal: AbortSignal.timeout(120000)
      });

      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const detail = typeof data?.detail === 'string' ? data.detail
          : typeof data?.error?.message === 'string' ? data.error.message
          : 'NVIDIA API request failed';
        return send(res, upstream.status, { error: detail.slice(0, 300), provider: 'nvidia' });
      }

      const content = data?.choices?.[0]?.message?.content;
      const answer = Array.isArray(content)
        ? content.map(part => typeof part === 'string' ? part : part?.text || '').join('')
        : typeof content === 'string' ? content : '';
      if (!answer.trim()) return send(res, 502, { error: 'أعاد NVIDIA رداً فارغاً.', provider: 'nvidia' });
      return send(res, 200, { response: answer, provider: 'nvidia', model: NVIDIA_MODEL });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return send(res, timedOut ? 504 : 502, {
        error: timedOut ? 'انتهت مهلة اتصال NVIDIA.' : 'تعذّر الاتصال بخدمة NVIDIA.',
        provider: 'nvidia'
      });
    }
  }

  // Nox remains available without changing its contract, but is never called without its own key.
  if (process.env.NOX_API_KEY) {
    try {
      const upstream = await fetch(NOX_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + process.env.NOX_API_KEY
        },
        body: JSON.stringify({ message, ...(sessionId ? { sessionId } : {}) }),
        signal: AbortSignal.timeout(120000)
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return send(res, upstream.status, { error: data?.error || 'Nox request failed' });
      const answer = data?.result?.message || data?.response || '';
      if (!answer) return send(res, 502, { error: 'أعادت Nox رداً فارغاً.' });
      return send(res, 200, { response: answer, sessionId: data?.sessionId, provider: 'nox' });
    } catch {
      return send(res, 502, { error: 'تعذّر الاتصال بخدمة Nox.' });
    }
  }

  return send(res, 503, {
    error: 'لا يوجد مفتاح NVIDIA_API_KEY. أضفه إلى Environment Variables في Vercel.',
    provider: null
  });
};
