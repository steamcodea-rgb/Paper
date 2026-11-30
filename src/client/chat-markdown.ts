export interface ChatMarkdownOptions {
  includePreviewButton?: boolean;
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  };
  return value.replace(/[&<>"]/g, (character) => entities[character] || character);
}

function renderInline(source: string): string {
  return source.split(/(`[^`\n]+`)/).map((part, index) => {
    if (index % 2) return "<code>" + escapeHtml(part.slice(1, -1)) + "</code>";
    let html = escapeHtml(part);
    html = html.replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g, (_match, a: string, b: string) => "<b>" + (a || b) + "</b>");
    html = html.replace(/(^|[^*\w])\*(\S(?:[^*\n]*?\S)?)\*(?![*\w])/g, "$1<i>$2</i>");
    html = html.replace(/~~([^~\n]+?)~~/g, "<s>$1</s>");
    html = html.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return html;
  }).join("");
}

function renderCodeBlock(language: string, source: string, options: ChatMarkdownOptions): string {
  const label = language || "code";
  const code = source.replace(/\n$/, "");
  const previewButton = options.includePreviewButton !== false
    && (/html|svg/i.test(label) || /<html|<!doctype/i.test(code))
    ? '<button type="button" data-a="pv">معاينة</button>' : "";
  return '<div class="cb"><div class="cbh"><span>' + escapeHtml(label)
    + '</span><span><button type="button" data-a="cp">نسخ</button>' + previewButton
    + '</span></div><pre>' + escapeHtml(code) + '</pre></div>';
}

function renderBlocks(source: string, options: ChatMarkdownOptions): string {
  const lines = source.replace(/\r/g, "").split("\n");
  const indentation = (line: string): number => line.match(/^\s*/)?.[0].length || 0;
  const listItem = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const tableRow = /^\s*\|.*\|\s*$/;
  let html = "";
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    let match: RegExpMatchArray | null;
    if (!line.trim()) { index++; continue; }
    if ((match = line.match(/^(#{1,6})\s+(.*)$/))) {
      const level = match[1].length;
      html += "<h" + level + ">" + renderInline(match[2]) + "</h" + level + ">";
      index++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { html += "<hr>"; index++; continue; }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, "")); index++;
      }
      html += "<blockquote>" + renderBlocks(quote.join("\n"), options) + "</blockquote>";
      continue;
    }
    if (tableRow.test(line) && index + 1 < lines.length
      && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[index + 1])) {
      const cells = (value: string): string[] => value.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const header = cells(line); index += 2;
      const rows: string[][] = [];
      while (index < lines.length && tableRow.test(lines[index])) { rows.push(cells(lines[index])); index++; }
      html += '<div class="tw"><table><thead><tr>' + header.map((cell) => "<th>" + renderInline(cell) + "</th>").join("")
        + "</tr></thead><tbody>" + rows.map((row) => "<tr>" + row.map((cell) => "<td>" + renderInline(cell) + "</td>").join("") + "</tr>").join("")
        + "</tbody></table></div>";
      continue;
    }
    if (listItem.test(line)) {
      const base = indentation(line);
      const tag = /^\s*\d/.test(line) ? "ol" : "ul";
      const items: Array<{ text: string; nested: string[] }> = [];
      while (index < lines.length) {
        const item = lines[index].match(listItem);
        if (item && indentation(lines[index]) === base) { items.push({ text: item[3], nested: [] }); index++; continue; }
        if (!lines[index].trim()) {
          let next = index;
          while (next < lines.length && !lines[next].trim()) next++;
          if (next < lines.length && listItem.test(lines[next]) && indentation(lines[next]) === base) { index = next; continue; }
          break;
        }
        if (items.length && indentation(lines[index]) > base) {
          items[items.length - 1].nested.push(lines[index].slice(Math.min(indentation(lines[index]), base + 2)));
          index++; continue;
        }
        break;
      }
      html += "<" + tag + ">" + items.map((item) => "<li>" + renderInline(item.text)
        + (item.nested.length ? renderBlocks(item.nested.join("\n"), options) : "") + "</li>").join("") + "</" + tag + ">";
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim()
      && !/^(#{1,6}\s|\s*>|\s*([-*+]|\d+[.)])\s)/.test(lines[index])
      && !tableRow.test(lines[index])) { paragraph.push(lines[index]); index++; }
    if (!paragraph.length) { paragraph.push(lines[index]); index++; }
    html += "<p>" + paragraph.map(renderInline).join("<br>") + "</p>";
  }
  return html;
}

export function renderChatMarkdown(source: string, options: ChatMarkdownOptions = {}): string {
  return source.split(/(```[\s\S]*?(?:```|$))/).map((part) => {
    const match = part.startsWith("```")
      && part.match(/^```([\w-]*)[^\S\n]*\n?([\s\S]*?)(?:```)?$/);
    return match ? renderCodeBlock(match[1], match[2], options) : renderBlocks(part, options);
  }).join("");
}

export const paperChatMarkdown = Object.freeze({ render: renderChatMarkdown });
