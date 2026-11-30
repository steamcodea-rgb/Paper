export type PreviewCodePart = "html" | "css" | "js";

export function normalizePreviewPath(value: unknown): string {
  let raw = String(value || "/").trim();
  try { raw = decodeURIComponent(raw); } catch { /* Keep malformed escapes literal. */ }
  raw = raw.split("#")[0].split("?")[0];
  if (!raw || raw === "/") return "/index.html";
  if (!raw.startsWith("/")) raw = "/" + raw;
  raw = raw.replace(/\\/g, "/").replace(/\/+/g, "/");
  const parts: string[] = [];
  for (const part of raw.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  raw = "/" + parts.join("/");
  if (!/\.[a-z0-9]{1,8}$/i.test(raw)) raw = raw.replace(/\/$/, "") + "/index.html";
  return raw;
}

export function extractPreviewCode(source: string, part: PreviewCodePart = "html"): string {
  if (part === "html") return source;
  const tag = part === "css" ? "style" : "script";
  const expression = new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "gi");
  const blocks = [...source.matchAll(expression)].map((match) => match[1] || "");
  return blocks.length ? blocks.join("\n\n") : part === "css"
    ? "لا يوجد CSS مضمّن في الصفحة."
    : "لا يوجد JavaScript مضمّن في الصفحة.";
}


export interface StudioPreviewOptions {
  html: string;
  setDocument: (frame: HTMLIFrameElement, html: string) => void;
  onOpen: () => void;
}

export function appendStudioPreview(container: HTMLElement, options: StudioPreviewOptions): HTMLDivElement {
  const card = document.createElement("div");
  card.className = "studio-preview-result";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", "فتح معاينة الصفحة بعد التعديل");
  card.innerHTML = '<span class="mini-page" aria-hidden="true"></span><span class="preview-result-copy"><strong>معاينة الصفحة</strong><small>فتح النسخة المحدّثة ←</small></span>';

  const viewport = card.querySelector<HTMLElement>(".mini-page");
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals");
  frame.setAttribute("title", "معاينة سطح المكتب المصغرة");
  frame.style.setProperty("width", "1200px", "important");
  frame.style.setProperty("min-width", "1200px", "important");
  frame.style.setProperty("max-width", "none", "important");
  frame.style.setProperty("height", "760px", "important");
  const fitMiniDesktop = (): void => {
    if (!viewport) return;
    frame.style.transform = "scale(" + viewport.clientWidth / 1200 + ")";
  };
  viewport?.appendChild(frame);
  fitMiniDesktop();
  if (viewport && "ResizeObserver" in window) {
    new ResizeObserver(fitMiniDesktop).observe(viewport);
  }

  options.setDocument(frame, options.html);
  card.addEventListener("click", options.onOpen);
  card.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      options.onOpen();
    }
  });
  container.appendChild(card);
  return card;
}

export const paperPreview = Object.freeze({ normalizePreviewPath, extractPreviewCode, appendStudioPreview });
