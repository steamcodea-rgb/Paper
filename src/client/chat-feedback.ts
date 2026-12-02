export type ChatFeedbackAction = "like" | "dislike";
export type ChatFeedbackSource = "chat" | "studio";

export interface FeedbackEntry {
  r?: string;
  t?: string;
  feedback?: {
    type?: ChatFeedbackAction | string;
    note?: string;
    at?: string;
    category?: string;
  };
}

export interface FeedbackStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface FeedbackRecord {
  type: ChatFeedbackAction;
  note: string;
  message: string;
  at: string;
  source: ChatFeedbackSource;
  category?: string;
}

export function saveFeedback(
  storage: FeedbackStorage,
  entry: FeedbackEntry,
  action: ChatFeedbackAction,
  source: ChatFeedbackSource,
  note: string,
  timestamp = new Date().toISOString(),
  category?: string,
): FeedbackEntry["feedback"] {
  const feedback = { type: action, note: String(note || "").trim(), at: timestamp, ...(category ? { category } : {}) };
  entry.feedback = feedback;

  let history: FeedbackRecord[] = [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem("pb_feedback") || "[]");
    history = Array.isArray(parsed) ? parsed : [];
  } catch {
    // A malformed previous value is treated as an empty feedback history.
  }

  history.push({
    type: action,
    note: feedback.note,
    message: String(entry.t || "").slice(0, 500),
    at: timestamp,
    source,
    ...(category ? { category } : {}),
  });

  try {
    storage.setItem("pb_feedback", JSON.stringify(history.slice(-100)));
  } catch {
    // Feedback remains attached to the current message if browser storage is unavailable.
  }

  return feedback;
}

export const paperChatFeedback = Object.freeze({ saveFeedback });
