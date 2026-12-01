export interface ParsedPageReply {
  html: string;
  say: string;
}

interface CodeBlocks {
  html: string[];
  css: string[];
  javascript: string[];
}

function unwrapReply(raw: unknown): string {
  let text = String(raw ?? "");
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const value = typeof parsed === "string" ? parsed
        : parsed && typeof parsed === "object"
          ? ((parsed as Record<string, unknown>).html
            || (parsed as Record<string, unknown>).code
            || (parsed as Record<string, unknown>).response
            || (parsed as Record<string, unknown>).text
            || "")
          : "";
      if (typeof value === "string" && value) text = value;
    } catch {
      // A non-JSON model response is handled as plain text.
    }
  }
  if (!text.includes("\n") && /\\n/.test(text)) {
    text = text.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\t/g, "\t");
  }
  if (/&lt;(!doctype|html|head|body|div)/i.test(text) && !/<(html|body|div)/i.test(text)) {
    text = text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  }
  return text;
}

export function parsePageReply(raw: unknown): ParsedPageReply {
  const text = unwrapReply(raw);
  const blocks: CodeBlocks = { html: [], css: [], javascript: [] };
  for (const match of text.matchAll(/```([\w-]*)[^\S\n]*\n?([\s\S]*?)(?:```|$)/g)) {
    const language = (match[1] || "").toLowerCase();
    const body = match[2] || "";
    if (language === "css") blocks.css.push(body);
    else if (language === "js" || language === "javascript") blocks.javascript.push(body);
    else if (language === "" || language === "html" || language === "xml" || language === "svg") blocks.html.push(body);
  }

  let html = "", remaining = "";
  const candidate = blocks.html.filter((value) => /<\w+/.test(value)).sort((a, b) => b.length - a.length)[0];
  if (candidate) {
    html = candidate;
    remaining = text.replace(/```[\s\S]*?(```|$)/g, "");
  } else {
    const start = text.search(/<!doctype html|<html[\s>]/i);
    if (start >= 0) {
      const end = text.toLowerCase().lastIndexOf("</html>");
      html = text.slice(start, end > start ? end + 7 : undefined);
      remaining = text.slice(0, start) + (end > start ? text.slice(end + 7) : "");
    } else {
      const match = text.match(/<(div|main|section|header|body|style|nav|article)[\s>][\s\S]*<\/\1>/i);
      if (match) {
        html = match[0];
        remaining = text.replace(match[0], "");
      }
    }
  }

  if (html.trim().length < 80 || !/<\/?(html|body|div|main|section|header|svg|canvas|style)/i.test(html)) {
    return {
      html: "",
      say: text.replace(/```[\s\S]*?(```|$)/g, "").trim().slice(0, 600) || text.trim().slice(0, 600),
    };
  }
  if (blocks.css.length && !/<style/i.test(html)) {
    const style = "<style>" + blocks.css.join("\n") + "</style>";
    html = html.includes("</head>") ? html.replace("</head>", () => style + "</head>") : style + html;
  }
  if (blocks.javascript.length && !/<scr[i]pt/i.test(html)) {
    const script = "<scr" + "ipt>" + blocks.javascript.join("\n") + "</scr" + "ipt>";
    html = html.includes("</body>") ? html.replace("</body>", () => script + "</body>") : html + script;
  }
  if (/<html/i.test(html)) {
    if (!/<\/html>/i.test(html)) html += (/<\/body>/i.test(html) ? "" : "\n</body>") + "\n</html>";
    if (!/<!doctype/i.test(html)) html = "<!DOCTYPE html>\n" + html;
  } else {
    html = "<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\">" + (/<body/i.test(html) ? html : "<body>" + html + "</body>") + "</html>";
  }
  return { html: html.trim(), say: remaining.replace(/\n{3,}/g, "\n\n").trim().slice(0, 600) };
}


export function polishPageHtml(input: string): string {
  let html = input;
  if (!/<html/i.test(html)) return html;
  const rtl = /[\\u0600-\\u06FF]/.test(html.replace(/<[^>]*>/g, " ").slice(0, 4000));
  if (!/<!doctype/i.test(html)) html = "<!DOCTYPE html>\\n" + html;
  html = html.replace(/<html\\b([^>]*)>/i, (match, attributes: string) =>
    match.slice(0, 5) +
    (/\\blang=/i.test(attributes) ? "" : ' lang="' + (rtl ? "ar" : "en") + '"') +
    (/\\bdir=/i.test(attributes) ? "" : ' dir="' + (rtl ? "rtl" : "ltr") + '"') +
    attributes + ">"
  );
  if (/<head[^>]*>/i.test(html)) {
    if (!/<meta[^>]+viewport/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (match) => match + '<meta name="viewport" content="width=device-width, initial-scale=1">');
    }
    if (!/<meta[^>]+charset/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (match) => match + '<meta charset="utf-8">');
    }
  }
  return html;
}

export const paperPageParser = Object.freeze({
  parseReply: parsePageReply,
  extract: (raw: unknown): string => parsePageReply(raw).html,
});
