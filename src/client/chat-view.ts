export interface ChatMessageRecord {
  r: string;
  t: string;
  e?: boolean | number;
  ok?: boolean | number;
  retryText?: string | null;
  thinkingDurationMs?: number;
  thinkingModel?: string;
  feedback?: { type?: string; note?: string; at?: string; category?: string };
  previewReady?: boolean | number;
  [key: string]: unknown;
}

export type ChatMessageAction = "retry" | "copy" | "like" | "dislike";
export type ChatMessageActionHandler = (action: ChatMessageAction, entry: ChatMessageRecord) => void;

export interface ChatMessageRenderOptions {
  scroller: HTMLElement;
  animate?: boolean;
  successMarkup?: string;
  renderMarkdown: (source: string) => string;
  follow: (scroller: HTMLElement) => void;
  reveal: (content: HTMLElement, text: string, scroller: HTMLElement) => Promise<void>;
  appendThinking?: (container: HTMLElement, entry: ChatMessageRecord) => void;
  markdownOnError?: boolean;
  onAction: ChatMessageActionHandler;
  onAfterReveal?: (node: HTMLElement, entry: ChatMessageRecord) => void;
}

const ACTIONS: Array<{ action: ChatMessageAction; label: string; path: string }> = [
  { action: "retry", label: "إعادة المحاولة", path: '<path d="M20 7v5h-5"/><path d="M4 17a8 8 0 0 0 13.7 1.7L20 15M4 9a8 8 0 0 1 13.7-1.7L20 10"/>' },
  { action: "copy", label: "نسخ الرد", path: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>' },
  { action: "like", label: "إعجاب", path: '<path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3zM7 10l5-8c2 0 3 2 2 4l-1 4h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 2H7"/>' },
  { action: "dislike", label: "عدم إعجاب", path: '<path d="M7 14V3H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3zM7 14l5 8c2 0 3-2 2-4l-1-4h6a2 2 0 0 0 2-2l-2-7a2 2 0 0 0-2-2H7"/>' },
];

export function getChatMessageActions(entry: ChatMessageRecord): ChatMessageAction[] {
  if (entry.r !== "a" || (Boolean(entry.e) && !entry.retryText)) return [];
  const actions: ChatMessageAction[] = [];
  if (entry.retryText) actions.push("retry");
  if (!entry.e) actions.push("copy", "like", "dislike");
  return actions;
}

function appendMessageActions(
  node: HTMLElement,
  entry: ChatMessageRecord,
  onAction: ChatMessageActionHandler,
): void {
  const actions = getChatMessageActions(entry);
  if (!actions.length) return;
  const bar = document.createElement("div");
  bar.className = "msg-actions";
  for (const action of actions) {
    const definition = ACTIONS.find((item) => item.action === action);
    if (!definition) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.title = definition.label;
    button.setAttribute("aria-label", definition.label);
    button.innerHTML = '<svg viewBox="0 0 24 24">' + definition.path + "</svg>";
    const feedbackType = action === "like" ? "like" : action === "dislike" ? "dislike" : "";
    if (feedbackType && entry.feedback?.type === feedbackType) button.setAttribute("aria-pressed", "true");
    bar.appendChild(button);
  }
  node.appendChild(bar);
  bar.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    const action = button?.dataset.action as ChatMessageAction | undefined;
    if (action && actions.includes(action)) onAction(action, entry);
  });
}

export function renderChatMessage(
  entry: ChatMessageRecord,
  options: ChatMessageRenderOptions,
): HTMLElement {
  const assistant = entry.r !== "u";
  const error = Boolean(entry.e);
  const node = document.createElement("div");
  node.className = "b " + (assistant ? (error ? "a e" : "a") : "u");

  if (assistant) {
    const markdown = !error || options.markdownOnError !== false;
    if (markdown) {
      node.classList.add("md");
      if (entry.thinkingDurationMs && entry.thinkingModel) options.appendThinking?.(node, entry);
      const content = document.createElement("div");
      content.className = "reply-content";
      node.appendChild(content);

      if (options.animate) {
        void options.reveal(content, entry.t, options.scroller).then(() => {
          appendMessageActions(node, entry, options.onAction);
          options.onAfterReveal?.(node, entry);
        });
      } else {
        content.innerHTML = options.renderMarkdown(entry.t);
        appendMessageActions(node, entry, options.onAction);
      }
    } else {
      node.textContent = entry.t;
      if (entry.thinkingDurationMs && entry.thinkingModel) options.appendThinking?.(node, entry);
      appendMessageActions(node, entry, options.onAction);
    }

    if (entry.ok) {
      const success = document.createElement("div");
      success.className = "ok";
      success.innerHTML = (options.successMarkup || "") + "<span>تم تحديث الصفحة</span>";
      node.appendChild(success);
    }
  } else {
    node.textContent = entry.t;
  }

  options.scroller.appendChild(node);
  options.follow(options.scroller);
  return node;
}

export const paperChatView = Object.freeze({ getChatMessageActions, renderChatMessage });
