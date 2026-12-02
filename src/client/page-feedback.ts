const MAX_NOTE_LENGTH = 500;
const STORAGE_PREFIX = "pb_page_feedback_";

type PageFeedbackStatus = "submitted" | "dismissed";

export function isValidPageRating(value: unknown): value is number {
  return Number.isInteger(value) && typeof value === "number" && value >= 1 && value <= 5;
}

export function isValidPageNote(value: string): boolean {
  return typeof value === "string" && value.trim().length <= MAX_NOTE_LENGTH;
}

function storageKey(pageId: string): string {
  return STORAGE_PREFIX + pageId;
}

function hasDecision(pageId: string): boolean {
  try {
    return localStorage.getItem(storageKey(pageId)) === "submitted"
      || localStorage.getItem(storageKey(pageId)) === "dismissed";
  } catch {
    return false;
  }
}

function rememberDecision(pageId: string, status: PageFeedbackStatus): void {
  try {
    localStorage.setItem(storageKey(pageId), status);
  } catch {
    // The server remains the durable record when browser storage is unavailable.
  }
}

async function persistDecision(
  pageId: string,
  status: PageFeedbackStatus,
  rating: number | null,
  note: string | null,
): Promise<boolean> {
  try {
    const response = await fetch("/api/page-feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify({ pageId, status, rating, note }),
    });
    const result = await response.json().catch(() => null) as { success?: boolean } | null;
    return response.ok && result?.success === true;
  } catch {
    return false;
  }
}

let root: HTMLElement | null = null;
let activePageId = "";

function ensureSheet(): HTMLElement {
  if (root?.isConnected) return root;

  root = document.createElement("div");
  root.id = "paperPageFeedbackRoot";
  root.className = "paper-page-feedback-root";
  root.hidden = true;
  root.innerHTML = `
    <button class="paper-page-feedback-backdrop" type="button" data-page-feedback-close aria-label="إغلاق التقييم"></button>
    <section class="paper-page-feedback-sheet" role="dialog" aria-modal="true" aria-labelledby="paperPageFeedbackTitle" dir="rtl">
      <header class="paper-page-feedback-header">
        <div>
          <h2 id="paperPageFeedbackTitle">قيّم تجربتك مع Paper</h2>
          <p>ما تقييمك للخدمة؟</p>
        </div>
        <button class="paper-page-feedback-close" type="button" data-page-feedback-close aria-label="إغلاق">×</button>
      </header>
      <form class="paper-page-feedback-form">
        <fieldset class="paper-page-feedback-rating">
          <legend>اختر تقييمك من 1 إلى 5</legend>
          <div class="paper-page-feedback-stars" role="group" aria-label="تقييم الخدمة من نجمة إلى خمس نجوم">
            ${[1, 2, 3, 4, 5].map((rating) => `
              <button type="button" class="paper-page-feedback-star" data-rating="${rating}" aria-label="${rating} من 5" aria-pressed="false">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.82 5.72 6.31.92-4.56 4.45 1.08 6.28L12 17.2l-5.65 2.97 1.08-6.28-4.56-4.45 6.31-.92L12 2.8Z"/></svg>
              </button>`).join("")}
          </div>
          <output class="paper-page-feedback-rating-label" aria-live="polite">لم يتم اختيار تقييم</output>
        </fieldset>
        <label class="paper-page-feedback-note-label" for="paperPageFeedbackNote">ملاحظتك <span>(اختياري)</span></label>
        <textarea id="paperPageFeedbackNote" class="paper-page-feedback-note" rows="3" maxlength="500" placeholder="شاركنا ما أعجبك أو ما يمكن تحسينه..."></textarea>
        <div class="paper-page-feedback-footer">
          <span class="paper-page-feedback-counter">0 / 500</span>
          <button class="paper-page-feedback-submit" type="submit" disabled>إرسال التقييم</button>
        </div>
      </form>
    </section>`;
  document.body.appendChild(root);

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const close = target.closest<HTMLButtonElement>("[data-page-feedback-close]");
    if (close) {
      closePageFeedbackSheet();
      return;
    }
    const star = target.closest<HTMLButtonElement>("[data-rating]");
    if (!star) return;
    const rating = Number(star.dataset.rating);
    if (!isValidPageRating(rating)) return;
    root?.querySelectorAll<HTMLButtonElement>("[data-rating]").forEach((button) => {
      const selected = Number(button.dataset.rating) <= rating;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(Number(button.dataset.rating) === rating));
    });
    const label = root?.querySelector<HTMLOutputElement>(".paper-page-feedback-rating-label");
    if (label) label.textContent = ["", "ضعيف جدًا", "ضعيف", "متوسط", "جيد", "ممتاز"][rating];
    const submit = root?.querySelector<HTMLButtonElement>(".paper-page-feedback-submit");
    if (submit) submit.disabled = false;
  });

  const note = root.querySelector<HTMLTextAreaElement>(".paper-page-feedback-note");
  note?.addEventListener("input", () => {
    const counter = root?.querySelector<HTMLElement>(".paper-page-feedback-counter");
    if (counter) counter.textContent = note.value.length + " / 500";
  });

  root.querySelector("form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!activePageId) return;
    const submit = root?.querySelector<HTMLButtonElement>(".paper-page-feedback-submit");
    const selected = root?.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-rating]');
    const rating = Number(selected?.dataset.rating);
    const noteValue = root?.querySelector<HTMLTextAreaElement>(".paper-page-feedback-note")?.value.trim() || "";
    if (!isValidPageRating(rating) || !isValidPageNote(noteValue) || submit?.disabled) return;

    const pageId = activePageId;
    if (submit) {
      submit.disabled = true;
      submit.textContent = "جارٍ الإرسال...";
    }
    const saved = await persistDecision(pageId, "submitted", rating, noteValue || null);
    if (!saved) {
      if (submit) {
        submit.disabled = false;
        submit.textContent = "إعادة المحاولة";
      }
      showToast("تعذّر إرسال تقييمك، حاول مرة أخرى");
      return;
    }

    rememberDecision(pageId, "submitted");
    closeSheetWithoutDismissal();
    showToast("تم إرسال رأيك");
  });

  document.addEventListener("keydown", handleEscape);
  return root;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
function showToast(message: string): void {
  const toast = document.querySelector<HTMLElement>("#toast");
  if (!toast) return;
  toast.textContent = message;
  try {
    (toast as HTMLElement & { showPopover?: () => void }).showPopover?.();
  } catch {
    // The visible class still provides the toast fallback.
  }
  toast.classList.add("on");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("on");
    try {
      (toast as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch {
      // Ignore browsers that do not support the Popover API.
    }
  }, 1800);
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === "Escape" && root && !root.hidden) closePageFeedbackSheet();
}

function closeSheetWithoutDismissal(): void {
  const sheet = root;
  if (!sheet) return;
  sheet.classList.remove("is-visible");
  activePageId = "";
  window.setTimeout(() => {
    if (!sheet.classList.contains("is-visible")) sheet.hidden = true;
  }, 260);
}

export function openPageFeedbackSheet(pageId: string): void {
  if (!pageId || hasDecision(pageId)) return;
  const sheet = ensureSheet();
  activePageId = pageId;
  const note = sheet.querySelector<HTMLTextAreaElement>(".paper-page-feedback-note");
  const submit = sheet.querySelector<HTMLButtonElement>(".paper-page-feedback-submit");
  const label = sheet.querySelector<HTMLOutputElement>(".paper-page-feedback-rating-label");
  const counter = sheet.querySelector<HTMLElement>(".paper-page-feedback-counter");
  if (note) note.value = "";
  if (submit) {
    submit.disabled = true;
    submit.textContent = "إرسال التقييم";
  }
  if (label) label.textContent = "لم يتم اختيار تقييم";
  if (counter) counter.textContent = "0 / 500";
  sheet.querySelectorAll<HTMLButtonElement>("[data-rating]").forEach((button) => {
    button.classList.remove("is-selected");
    button.setAttribute("aria-pressed", "false");
  });
  sheet.hidden = false;
  requestAnimationFrame(() => {
    sheet.classList.add("is-visible");
    sheet.querySelector<HTMLButtonElement>(".paper-page-feedback-close")?.focus({ preventScroll: true });
  });
}

export function closePageFeedbackSheet(): void {
  const pageId = activePageId;
  if (!pageId) return;
  rememberDecision(pageId, "dismissed");
  void persistDecision(pageId, "dismissed", null, null);
  closeSheetWithoutDismissal();
}

export const paperPageFeedback = Object.freeze({
  open: openPageFeedbackSheet,
  close: closePageFeedbackSheet,
  isValidPageRating,
  isValidPageNote,
});
