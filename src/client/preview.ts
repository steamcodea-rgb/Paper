export type PreviewCodePart = "html" | "css" | "js";

export function normalizePreviewPath(value: unknown): string {
  let raw = String(value || "/").trim();
  try { raw = decodeURIComponent(raw); } catch { /* Keep malformed escapes literal. */ }
  raw = raw.split("#")[0].split("?")[0];
  if (!raw || raw === "/") return "/index.html";
  if (!raw.startsWith("/")) raw = "/" + raw;
  raw = raw.replace(/\\/g, "/").replace(/\\/+/g, "/");
  const parts: string[] = [];
  for (const part of raw.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  raw = "/" + parts.join("/");
  if (!/\\.[a-z0-9]{1,8}$/i.test(raw)) raw = raw.replace(/\\/$/, "") + "/index.html";
  return raw;
}

export function extractPreviewCode(source: string, part: PreviewCodePart = "html"): string {
  if (part === "html") return source;
  const tag = part === "css" ? "style" : "script";
  const expression = new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "gi");
  const blocks = [...source.matchAll(expression)].map((match) => match[1] || "");
  return blocks.length ? blocks.join("\\n\\n") : part === "css"
    ? "لا يوجد CSS مضمّن في الصفحة."
    : "لا يوجد JavaScript مضمّن في الصفحة.";
}

export const paperPreview = Object.freeze({ normalizePreviewPath, extractPreviewCode });
