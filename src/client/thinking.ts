export type ThinkingStatus = "complete" | "stopped" | "interrupted" | "provider_error" | "failed";

export interface ThinkingResult {
  ok?: boolean;
  msg?: string;
  failureType?: "stopped" | "provider" | "request" | "connection";
}

export interface ThinkingEntry {
  thinkingStatus?: Exclude<ThinkingStatus, "complete">;
  thinkingDurationMs?: number;
  thinkingModel?: string;
  thinkingExpanded?: boolean;
  thinkingReasoning?: string;
}

export interface ThinkingUiOptions {
  imageForModel: (model: string) => string;
  renderMarkdown: (source: string) => string;
  activeReasoning?: string;
  onActiveReasoningNode?: (node: HTMLDivElement) => void;
  onExpandedChange?: (expanded: boolean) => void;
}

export function getThinkingStatus(result: ThinkingResult | null | undefined): ThinkingStatus {
  if (result?.ok) return "complete";
  const message = String(result?.msg || "");
  if (/AbortError|تم إيقاف|إيقاف الاستجابة/i.test(message)) return "stopped";
  if (result?.failureType === "connection" || /انقطع الاتصال|تعذّر الاتصال|الاتصال بالخادم|انتهت مهلة الاتصال/i.test(message)) return "interrupted";
  if (result?.failureType === "provider") return "provider_error";
  return "failed";
}

export function formatThinkingDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return "استغرق التفكير " + (minutes ? minutes + "m " + remainder + "s" : remainder + "s");
}

export function getThinkingCaption(entry: ThinkingEntry | null | undefined, active = false): string {
  if (active) return "يفكر...";
  const duration = formatThinkingDuration(entry?.thinkingDurationMs || 0);
  switch (entry?.thinkingStatus) {
    case "interrupted": return "انقطع الاتصال · " + duration;
    case "stopped": return "تم إيقاف الاستجابة · " + duration;
    case "provider_error": return "رفض مزود النموذج الطلب · " + duration;
    case "failed": return "تعذّر إكمال الاستجابة · " + duration;
    default: return "استغرق التفكير " + duration.replace("استغرق التفكير ", "");
  }
}


export function createThinkingToggle(
  container: HTMLElement,
  entry: ThinkingEntry | null | undefined,
  active: boolean,
  options: ThinkingUiOptions,
): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.className = "studio-thinking-wrap";
  const label = document.createElement("button");
  label.type = "button";
  label.className = "studio-thinking-label";
  const expanded = !!entry?.thinkingExpanded;
  label.setAttribute("aria-expanded", String(expanded));

  const icon = document.createElement("img");
  icon.src = options.imageForModel(entry?.thinkingModel || "gpt-6");
  icon.alt = "";
  const caption = document.createElement("span");
  caption.textContent = getThinkingCaption(entry, active);
  if (active) caption.classList.add("is-thinking");

  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("fill", "none");
  chevron.setAttribute("stroke", "currentColor");
  chevron.setAttribute("stroke-width", "2");
  chevron.setAttribute("stroke-linecap", "round");
  chevron.setAttribute("stroke-linejoin", "round");
  chevron.classList.add("studio-thinking-chevron");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m9 18 6-6-6-6");
  chevron.appendChild(path);
  label.append(icon, caption, chevron);

  const reasoning = document.createElement("div");
  reasoning.className = "studio-thinking-live-reasoning md";
  reasoning.hidden = !active && !expanded;
  const reasoningText = entry?.thinkingReasoning || (active ? options.activeReasoning : "") || "";
  reasoning.innerHTML = reasoningText ? options.renderMarkdown(reasoningText) : "";
  if (active) options.onActiveReasoningNode?.(reasoning);
  if (expanded) wrap.classList.add("is-expanded");

  label.addEventListener("click", () => {
    const wasExpanded = label.getAttribute("aria-expanded") === "true";
    const next = !wasExpanded;
    label.setAttribute("aria-expanded", String(next));
    wrap.classList.toggle("is-expanded", next);
    reasoning.hidden = !active && !next;
    if (active) options.onExpandedChange?.(next);
    if (!wasExpanded) reasoning.scrollTop = reasoning.scrollHeight;
  });
  wrap.append(label, reasoning);
  container.appendChild(wrap);
  return wrap;
}

export function createStudioThinkingIndicator(
  container: HTMLElement,
  entry: ThinkingEntry | null | undefined,
  active: boolean,
  imageForModel: (model: string) => string,
  startedAt = Date.now(),
): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.className = "studio-thinking-wrap";
  const label = document.createElement("div");
  label.className = "studio-thinking-label";
  const icon = document.createElement("img");
  icon.src = imageForModel(entry?.thinkingModel || "gpt-6");
  icon.alt = "";
  const caption = document.createElement("span");
  caption.textContent = getThinkingCaption(entry, active);
  if (active) {
    caption.classList.add("thinking-clock");
    caption.dataset.start = String(startedAt);
  }
  label.append(icon, caption);
  wrap.append(label);
  container.appendChild(wrap);
  return wrap;
}

export function createGPTThinkingStatus(
  container: HTMLElement,
  entry: ThinkingEntry | null | undefined,
  active: boolean,
  imageForModel: (model: string) => string,
): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.className = "gpt-thinking-status";
  const icon = document.createElement("img");
  icon.src = imageForModel("gpt-6");
  icon.alt = "";
  const caption = document.createElement("span");
  caption.textContent = active
    ? "يفكر..."
    : "استغرق تفكير " + formatThinkingDuration(entry?.thinkingDurationMs || 0).replace("استغرق التفكير ", "");
  if (active) caption.classList.add("is-thinking");
  wrap.append(icon, caption);
  if (active) {
    const dots = document.createElement("span");
    dots.className = "gpt-thinking-dots";
    dots.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 3; index += 1) {
      dots.appendChild(document.createElement("i"));
    }
    wrap.appendChild(dots);
  }
  container.appendChild(wrap);
  return wrap;
}

export const paperThinking = Object.freeze({
  getThinkingStatus,
  formatThinkingDuration,
  getThinkingCaption,
  createThinkingToggle,
  createStudioThinkingIndicator,
  createGPTThinkingStatus,
});
