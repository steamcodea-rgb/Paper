// Vercel Node.js Function: NVIDIA primary, Nox retained as optional provider.
// Add these values in Vercel > Project Settings > Environment Variables.
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY || '';
const NOX_API_KEY = process.env.NOX_API_KEY || '';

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
    return send(res, 405, { success: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); }
    catch { return send(res, 400, { success: false, error: 'Invalid JSON body' }); }
  }

  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) return send(res, 400, { success: false, error: 'اكتب رسالة أولاً.' });
  if (message.length > 30000) return send(res, 413, { success: false, error: 'النص أطول من الحد المسموح.' });

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : undefined;

  // NVIDIA is primary. The key is never sent to the browser.
  if (NVIDIA_API_KEY) {
    try {
      const upstream = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + NVIDIA_API_KEY,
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
        return send(res, upstream.status, {
          success: false, error: detail.slice(0, 300), provider: 'nvidia'
        });
      }

      const content = data?.choices?.[0]?.message?.content;
      const answer = Array.isArray(content)
        ? content.map(part => typeof part === 'string' ? part : part?.text || '').join('')
        : typeof content === 'string' ? content : '';

      if (!answer.trim()) {
        return send(res, 502, {
          success: false, error: 'أعاد NVIDIA رداً فارغاً.', provider: 'nvidia'
        });
      }

      // Keep both response shapes for compatibility with the current Paper frontend.
      return send(res, 200, {
        success: true,
        result: { message: answer },
        response: answer,
        provider: 'nvidia',
        model: data?.model || NVIDIA_MODEL,
        access: 'api_key'
      });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return send(res, timedOut ? 504 : 502, {
        success: false,
        error: timedOut ? 'انتهت مهلة اتصال NVIDIA.' : 'تعذّر الاتصال بخدمة NVIDIA.',
        provider: 'nvidia'
      });
    }
  }

  // Preserve the existing Nox ChatGPT contract, but never call it without NOX_API_KEY.
  if (NOX_API_KEY) {
    try {
      const upstream = await fetch(NOX_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + NOX_API_KEY
        },
        body: JSON.stringify({ message, ...(sessionId ? { sessionId } : {}) }),
        signal: AbortSignal.timeout(120000)
      });

      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || data?.success === false) {
        return send(res, upstream.status || 502, {
          success: false,
          error: typeof data?.error === 'string' ? data.error : 'Nox request failed',
          provider: 'nox'
        });
      }

      const answer = data?.result?.message || data?.response || data?.text || '';
      if (typeof answer !== 'string' || !answer.trim()) {
        return send(res, 502, {
          success: false, error: 'أعادت Nox رداً فارغاً.', provider: 'nox'
        });
      }

      return send(res, 200, {
        success: true,
        result: { message: answer },
        response: answer,
        ...(data.sessionId ? { sessionId: data.sessionId } : {}),
        provider: data.provider || 'nox',
        model: data.model || 'chatgpt',
        access: data.access || 'api_key'
      });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return send(res, timedOut ? 504 : 502, {
        success: false,
        error: timedOut ? 'انتهت مهلة اتصال Nox.' : 'تعذّر الاتصال بخدمة Nox.',
        provider: 'nox'
      });
    }
  }

  return send(res, 503, {
    success: false,
    error: 'لا يوجد مفتاح NVIDIA_API_KEY. أضفه إلى Environment Variables في Vercel.',
    code: 'PROVIDER_NOT_CONFIGURED',
    provider: null
  });
};
