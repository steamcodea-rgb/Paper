export function sameOriginBrowserRequest(origin: string | null, requestHost: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    return (parsed.protocol === "https:" || (local && parsed.protocol === "http:")) && parsed.host === requestHost;
  } catch {
    return false;
  }
}

export async function readLimitedBody(
  body: ReadableStream<Uint8Array> | null,
  contentLength: string | null,
  maxBytes: number,
): Promise<string | null> {
  const declared = Number(contentLength || 0);
  if (declared > maxBytes || !body) return null;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let output = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      output += decoder.decode(value, { stream: true });
    }
    return output + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
