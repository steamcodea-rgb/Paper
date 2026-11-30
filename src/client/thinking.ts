export type ThinkingStatus = "complete" | "stopped" | "interrupted" | "provider_error" | "failed";

export interface ThinkingResult {
  ok?: boolean;
  msg?: string;
  failureType?: "stopped" | "provider" | "request" | "connection";
}

export interface ThinkingEntry {
  thinkingStatus?: Exclude<ThinkingStatus, "complete">;
  thinkingDurationMs?: number;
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

export const paperThinking = Object.freeze({
  getThinkingStatus,
  formatThinkingDuration,
  getThinkingCaption,
});
