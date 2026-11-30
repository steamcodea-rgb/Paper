export type ReplyChunkHandler = (chunk: string) => void;
export type ReplyMarkdownRenderer = (source: string) => string;
export type ReplyFollowHandler = (scroller: HTMLElement) => void;

export async function simulateReplyStream(text: string, onChunk: ReplyChunkHandler): Promise<void> {
  const words = String(text).match(/\S+\s*/g) || [];
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const push = (): void => {
        if (index >= words.length) { controller.close(); return; }
        const chunk = words[index++];
        controller.enqueue(new TextEncoder().encode("data: " + JSON.stringify(chunk) + "\n\n"));
        const pause = /[.!?؟؛:]\s*$/.test(chunk) ? 190
          : /[,،]\s*$/.test(chunk) ? 115
          : /\n/.test(chunk) ? 100 : 62;
        setTimeout(push, pause);
      };
      push();
    },
  });

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const line = frame.split("\n").find((item) => item.startsWith("data:"));
        if (line) {
          try {
            const chunk: unknown = JSON.parse(line.slice(5).trim());
            if (typeof chunk === "string") onChunk(chunk);
          } catch {
            // Ignore malformed frames, matching the previous renderer.
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function revealReply(
  content: HTMLElement,
  text: string,
  scroller: HTMLElement,
  renderMarkdown: ReplyMarkdownRenderer,
  follow: ReplyFollowHandler,
): Promise<void> {
  let revealed = "";
  await simulateReplyStream(text, (chunk) => {
    revealed += chunk;
    content.innerHTML = renderMarkdown(revealed);
    follow(scroller);
  });
  content.innerHTML = renderMarkdown(text);
  follow(scroller);
}

export const paperChatRenderer = Object.freeze({ simulateReplyStream, revealReply });
