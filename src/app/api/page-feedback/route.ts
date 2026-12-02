import { NextResponse, type NextRequest } from "next/server";
import { readLimitedBody, sameOriginBrowserRequest } from "@/server/security/request";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 2 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 10;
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
    return json(429, { success: false, error: "Too many submissions. Try again shortly." });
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
  const pageId = typeof input.pageId === "string" ? input.pageId.trim() : "";
  const status = input.status;
  const rating = input.rating;
  if (input.note !== null && input.note !== undefined && typeof input.note !== "string") {
    return json(400, { success: false, error: "Invalid note." });
  }
  const note = typeof input.note === "string" ? input.note.trim() : "";

  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(pageId)) {
    return json(400, { success: false, error: "Invalid page identifier." });
  }
  if (status !== "submitted" && status !== "dismissed") {
    return json(400, { success: false, error: "Invalid feedback status." });
  }
  if (status === "submitted") {
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return json(400, { success: false, error: "Choose a rating from 1 to 5." });
    }
    if (!note || note.length > 500) {
      return json(400, { success: false, error: "Enter a note of up to 500 characters." });
    }
  } else if (rating !== null && rating !== undefined || note) {
    return json(400, { success: false, error: "Dismissal cannot include a rating or note." });
  }

  const supabaseUrl = process.env.PAPER_FEEDBACK_SUPABASE_URL?.trim();
  const supabaseKey = process.env.PAPER_FEEDBACK_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseKey) {
    return json(503, { success: false, error: "Feedback service is unavailable." });
  }

  try {
    const endpoint = new URL("/rest/v1/rpc/submit_page_feedback", supabaseUrl);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        p_page_id: pageId,
        p_rating: status === "submitted" ? rating : null,
        p_note: status === "submitted" ? note : null,
        p_status: status,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      console.error("[page-feedback] database RPC failed", {
        status: response.status,
        code: response.headers.get("content-type"),
      });
      return json(502, { success: false, error: "Could not save page feedback." });
    }
    return json(200, { success: true });
  } catch (error) {
    console.error("[page-feedback] database request failed", error instanceof Error ? error.name : "unknown");
    return json(502, { success: false, error: "Could not save page feedback." });
  }
}
