import type { ChatMessageAction, ChatMessageRecord } from "./chat-view";
import { saveFeedback } from "./chat-feedback";

export type ChatFeedbackSource = "chat" | "studio";

export interface OpenFeedbackOptions {
  entry: ChatMessageRecord;
  action: Extract<ChatMessageAction, "like" | "dislike">;
  source: ChatFeedbackSource;
  onSave: () => void;
}

const LIKE_OPTIONS = [
  "الإجابة دقيقة وصحيحة",
  "الشرح واضح وسهل الفهم",
  "الحل مفيد وعملي",
  "الاستجابة سريعة",
  "أسلوب الإجابة مناسب",
] as const;

const DISLIKE_OPTIONS = ["ضار / غير آمن", "مزيف", "غير مفيد", "آخرون"] as const;

let root: HTMLElement | null = null;
let active: OpenFeedbackOptions | null = null;
let selectedLike = new Set<string>();
let selectedDislike = "";

let toastTimer: ReturnType<typeof setTimeout> | undefined;
function showFeedbackToast(message: string): void {
  const toast = document.querySelector<HTMLElement>("#toast");
  if (!toast) return;
  toast.textContent = message;
  try {
    (toast as HTMLElement & { showPopover?: () => void }).showPopover?.();
  } catch {
    // Keep the class-based fallback for browsers without Popover support.
  }
  toast.classList.add("on");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("on");
    try {
      (toast as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch {
      // Ignore unsupported Popover APIs.
    }
  }, 1800);
}

function ensureSheet(): HTMLElement {
  if (root?.isConnected) return root;
  root = document.createElement("div");
  root.id = "paperFeedbackRoot";
  root.className = "paper-feedback-root";
  root.hidden = true;
  root.innerHTML = `
    <button class="paper-feedback-backdrop" type="button" data-feedback-close aria-label="إغلاق التعليقات"></button>
    <section class="paper-feedback-sheet" role="dialog" aria-modal="true" aria-labelledby="paperFeedbackTitle" dir="rtl">
      <header class="paper-feedback-header">
        <button class="paper-feedback-close" type="button" data-feedback-close aria-label="إغلاق"><span aria-hidden="true">×</span></button>
        <h2 id="paperFeedbackTitle"></h2>
        <span class="paper-feedback-header-space" aria-hidden="true"></span>
      </header>
      <form class="paper-feedback-form">
        <div class="paper-feedback-dislike" hidden>
          <div class="paper-feedback-chips"></div>
          <textarea class="paper-feedback-note" rows="5" maxlength="2000" placeholder="نقدر ملاحظاتك، يرجى مشاركة أي تعليقات أو اقتراحات لديك لمساعدتنا على التحسين."></textarea>
        </div>
        <div class="paper-feedback-like" hidden>
          <div class="paper-feedback-options"></div>
        </div>
        <button class="paper-feedback-submit" type="submit">إرسال</button>
      </form>
    </section>`;
  document.body.appendChild(root);

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("[data-feedback-close]")) closeFeedbackSheet();
  });
  root.querySelector(".paper-feedback-chips")?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const chip = target.closest<HTMLButtonElement>("[data-feedback-category]");
    if (!chip) return;
    selectedDislike = chip.dataset.feedbackCategory || "";
    root?.querySelectorAll<HTMLButtonElement>("[data-feedback-category]").forEach((button) => {
      const selected = button === chip;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  });
  root.querySelector(".paper-feedback-options")?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const option = target.closest<HTMLButtonElement>("[data-feedback-option]");
    if (!option) return;
    const value = option.dataset.feedbackOption || "";
    if (selectedLike.has(value)) selectedLike.delete(value);
    else selectedLike.add(value);
    const selected = selectedLike.has(value);
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
  root.querySelector("form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!active) return;
    const submit = root?.querySelector<HTMLButtonElement>(".paper-feedback-submit");
    if (submit?.disabled) return;
    const note = root?.querySelector<HTMLTextAreaElement>(".paper-feedback-note")?.value.trim() || "";
    const categories = active.action === "like"
      ? [...selectedLike].join("، ")
      : selectedDislike;
    if (active.action === "like" && !categories) return;
    if (active.action === "dislike" && !categories && !note) return;

    const current = active;
    if (submit) {
      submit.disabled = true;
      submit.textContent = "جارٍ الإرسال...";
    }
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({
          feedbackType: current.action,
          selectedOption: categories || "",
          note,
          pagePath: window.location.pathname,
        }),
      });
      const result = await response.json().catch(() => null) as { success?: boolean } | null;
      if (!response.ok || !result?.success) throw new Error("Feedback submission failed.");

      saveFeedback(localStorage, current.entry, current.action, current.source, note, undefined, categories || undefined);
      const onSave = current.onSave;
      closeFeedbackSheet();
      onSave();
      showFeedbackToast("تم إرسال ملاحظاتك");
    } catch {
      if (submit) {
        submit.disabled = false;
        submit.textContent = "إعادة المحاولة";
      }
      showFeedbackToast("تعذّر إرسال ملاحظاتك، حاول مرة أخرى");
    }
  });
  document.addEventListener("keydown", handleEscape);
  return root;
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === "Escape" && root && !root.hidden) closeFeedbackSheet();
}

export function openFeedbackSheet(options: OpenFeedbackOptions): void {
  // A message accepts one feedback submission only, regardless of its type.
  // Keep the already-selected action visible and prevent reopening its sheet.
  if (options.entry.feedback?.type === "like" || options.entry.feedback?.type === "dislike") return;

  const sheet = ensureSheet();
  active = options;
  selectedLike = new Set();
  selectedDislike = "";
  const isLike = options.action === "like";
  const title = sheet.querySelector<HTMLElement>("#paperFeedbackTitle");
  const dislike = sheet.querySelector<HTMLElement>(".paper-feedback-dislike");
  const like = sheet.querySelector<HTMLElement>(".paper-feedback-like");
  const chips = sheet.querySelector<HTMLElement>(".paper-feedback-chips");
  const choices = sheet.querySelector<HTMLElement>(".paper-feedback-options");
  const note = sheet.querySelector<HTMLTextAreaElement>(".paper-feedback-note");
  if (!title || !dislike || !like || !chips || !choices || !note) return;

  title.textContent = isLike ? "ما الذي أعجبك؟" : "تعليقات";
  dislike.hidden = isLike;
  like.hidden = !isLike;
  note.value = "";
  chips.innerHTML = DISLIKE_OPTIONS.map((label) =>
    `<button class="paper-feedback-chip" type="button" data-feedback-category="${label}" aria-pressed="false">${label}</button>`
  ).join("");
  choices.innerHTML = LIKE_OPTIONS.map((label) =>
    `<button class="paper-feedback-option" type="button" data-feedback-option="${label}" aria-pressed="false"><span class="paper-feedback-option-label">${label}</span><span class="paper-feedback-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg></span></button>`
  ).join("");

  sheet.hidden = false;
  requestAnimationFrame(() => {
    sheet.classList.add("is-visible");
    sheet.querySelector<HTMLButtonElement>(".paper-feedback-close")?.focus({ preventScroll: true });
  });
}

export function closeFeedbackSheet(): void {
  const sheet = root;
  if (!sheet) return;
  sheet.classList.remove("is-visible");
  active = null;
  window.setTimeout(() => {
    if (!sheet.classList.contains("is-visible")) sheet.hidden = true;
  }, 260);
}

export const paperChatFeedbackUI = Object.freeze({ open: openFeedbackSheet, close: closeFeedbackSheet });
