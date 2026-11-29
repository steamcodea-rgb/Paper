// Vercel Serverless Function — explicit model routing: MiniMax via NVIDIA, GPT-6 via Nox.
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MINIMAX_MODEL = 'minimaxai/minimax-m3.1-flash';
const STEPFUN_MODEL = 'stepfun-ai/step-5-preview';
const NOX_URL = 'https://nox.bmg-inc.web.id/api/v1/ai/chatgpt';
const MAX_PROMPT_LENGTH = 30000;
const TIMEOUT_MS = 300000;

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, error: 'Method not allowed.' });
  }

  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.slice(0, 12000) : '';
  const requestedModel = ['minimax', 'stepfun'].includes(req.body?.model) ? req.body.model : 'gpt-6';

  if (!prompt.trim()) return sendJson(res, 400, { success: false, error: 'الطلب فارغ.' });
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return sendJson(res, 413, { success: false, error: 'تجاوز الطلب الحد الأقصى البالغ 30000 حرف.' });
  }

  const nvidiaKey = String(process.env.NVIDIA_API_KEY || '').trim();
  const noxKey = String(process.env.NOX_API_KEY || '').trim();
  if (['minimax', 'stepfun'].includes(requestedModel) && !nvidiaKey) {
    return sendJson(res, 503, { success: false, error: 'اخترت نموذج NVIDIA، لكن NVIDIA_API_KEY غير مضبوط في إعدادات Vercel.' });
  }
  if (requestedModel === 'gpt-6' && !noxKey) {
    return sendJson(res, 503, { success: false, error: 'اخترت GPT-6، لكن NOX_API_KEY غير مضبوط في إعدادات Vercel.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    if (['minimax', 'stepfun'].includes(requestedModel)) {
      const isStepfun = requestedModel === 'stepfun';
      const upstream = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + nvidiaKey,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream'
        },
        body: JSON.stringify({
          model: isStepfun ? STEPFUN_MODEL : MINIMAX_MODEL,
          messages: [{ role: 'user', content: prompt }],
          temperature: isStepfun ? 1.0 : 0.7,
          top_p: isStepfun ? 0.95 : 0.9,
          max_tokens: isStepfun ? 32768 : 16384,
          ...(isStepfun ? { chat_template_kwargs: { enable_thinking: true, preserve_thinking: true } } : { reasoning_effort: 'high' }),
          stream: true
        }),
        signal: controller.signal
      });

      if (!upstream.ok) {
        const raw = await upstream.text().catch(() => '');
        let message = raw || 'NVIDIA API request failed.';
        try {
          const parsed = JSON.parse(raw);
          message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
        } catch (_) {}
        return sendJson(res, upstream.status, { success: false, error: String(message).slice(0, 500) });
      }

      if (!upstream.body) return sendJson(res, 502, { success: false, error: 'NVIDIA returned an empty stream.' });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.socket?.setNoDelay?.(true);
      res.flushHeaders?.();

      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (res.destroyed) {
            await reader.cancel().catch(() => {});
            return;
          }
          if (!res.write(Buffer.from(value))) {
            await new Promise(resolve => res.once('drain', resolve));
          }
        }
        res.end();
      } finally {
        reader.releaseLock();
      }
      return;
    }

    const upstream = await fetch(NOX_URL, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + noxKey,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        message: prompt,
        model: 'default',
        ...(sessionId ? { sessionId } : {})
      }),
      signal: controller.signal
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || data?.success === false) {
      return sendJson(res, upstream.status || 502, {
        success: false,
        error: String(data?.error || data?.message || 'Nox API request failed.').slice(0, 500)
      });
    }
    return sendJson(res, 200, data);
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    return sendJson(res, timedOut ? 504 : 502, {
      success: false,
      error: timedOut ? 'انتهت مهلة الاتصال بمزود الذكاء الاصطناعي.' : String(error?.message || 'Upstream request failed.').slice(0, 300)
    });
  } finally {
    clearTimeout(timeout);
  }
};
