export interface PagePromptOptions {
  rules: string;
  hint?: string;
  request: string;
  current?: string;
  brief?: string;
}
export interface PageChatPromptOptions { rules: string; message: string; current: string }
export function squeezePageSource(source: string): string {
  return source.replace(/<!-{2}[\s\S]*?-{2}>/g, "")
    .replace(/[ \t]+\n/g, "\n").replace(/\n\s*\n+/g, "\n")
    .replace(/^[ \t]+/gm, "");
}
export function composePagePrompt(options: PagePromptOptions): string {
  let prompt = options.rules + (options.hint || "");
  if (options.current) prompt += "\n\n### CURRENT PAGE ###\n" + squeezePageSource(options.current) + "\n### END CURRENT PAGE ###";
  if (options.brief) prompt += "\n\n### DESIGN BRIEF (follow it faithfully) ###\n" + options.brief + "\n### END DESIGN BRIEF ###";
  return prompt + "\n\n### USER REQUEST ###\n" + options.request + "\n### END USER REQUEST ###\n\nReply now with the code block only.";
}
export function composePageChatPrompt(options: PageChatPromptOptions): string {
  return options.rules + "\n\n### CURRENT PAGE ###\n" + squeezePageSource(options.current) +
    "\n### END CURRENT PAGE ###\n\n### USER MESSAGE ###\n" + options.message + "\n### END USER MESSAGE ###";
}
export function composeGeneralChatPrompt(systemRules: string, message: string): string {
  return systemRules + "\n\n### USER MESSAGE ###\n" + message + "\n### END USER MESSAGE ###";
}
export const paperPrompts = Object.freeze({ squeezePageSource, composePagePrompt, composePageChatPrompt, composeGeneralChatPrompt });
