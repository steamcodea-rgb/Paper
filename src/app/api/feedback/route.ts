import { NextResponse, type NextRequest } from "next/server";
import { readLimitedBody, sameOriginBrowserRequest } from "@/server/security/request";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 4 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 6;
const requests = new Map<string, number[]>();

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function allowRequest(ip: string): boolean {
  const now = Date.now();
  const recent = (requests.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requests.set(ip, recent);
    return false;
  }
  recent.push(now);
  requests.set(ip, recent);
  if (requests.size > 5000) {
    for (const [key, values] of requests) {
      if (!values.some((time) => now - time < RATE_WINDOW_MS)) requests.delete(key);
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  if (!sameOriginBrowserRequest(req.headers.get("origin"), req.nextUrl.host)) {
    return json(403, { success: false, error: "Request rejected." });
  }
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json(415, { success: false, error: "Unsupported request format." });
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowRequest(forwarded)) {
    return json(429, { success: false, error: "Too many feedback submissions. Try again shortly." });
  }

  const raw = await readLimitedBody(req.body, req.headers.get("content-length"), MAX_BODY_BYTES);
  if (raw === null) return json(413, { success: false, error: "Request is too large." });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { success: false, error: "Invalid request." });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json(400, { success: false, error: "Invalid request." });
  }

  const input = body as Record<string, unknown>;
  const feedbackType = input.feedbackType;
  const selectedOption = typeof input.selectedOption === "string" ? input.selectedOption.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const pagePath = typeof input.pagePath === "string" ? input.pagePath.trim() : "";

  if (feedbackType !== "like" && feedbackType !== "dislike") {
    return json(400, { success: false, error: "Invalid feedback type." });
  }
  if (selectedOption.length > 120 || note.length > 2000 || pagePath.length > 500) {
    return json(400, { success: false, error: "Feedback is too long." });
  }
  if (!selectedOption && !note) {
    return json(400, { success: false, error: "Feedback cannot be empty." });
  }
  if (feedbackType === "like" && !selectedOption) {
    return json(400, { success: false, error: "Choose what you liked." });
  }

  const supabaseUrl = process.env.PAPER_FEEDBACK_SUPABASE_URL?.trim();
  const supabaseKey = process.env.PAPER_FEEDBACK_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseKey) {
    return json(503, { success: false, error: "Feedback service is unavailable." });
  }

  try {
    const endpoint = new URL("/rest/v1/rpc/submit_paper_feedback", supabaseUrl);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        p_feedback_type: feedbackType,
        p_selected_option: selectedOption || null,
        p_note: note || null,
        p_page_path: pagePath || null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return json(502, { success: false, error: "Could not save feedback." });
    }
    return json(200, { success: true });
  } catch {
    return json(502, { success: false, error: "Could not save feedback." });
  }
}
