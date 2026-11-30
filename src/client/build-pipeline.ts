import type { ModelId } from "./ai-client";

export interface BuildApiResult {
  ok: boolean;
  text?: string;
  msg?: string;
}

export interface BuildPageResult {
  html: string;
  say?: string;
}

export interface BuildPipelineOptions {
  text: string;
  currentHtml: string;
  brief: string;
  includePlan: boolean;
  planRules: string;
  hint: string;
  activeModel: ModelId;
  signal: AbortSignal;
  wrapPrompt: (idea: string, current: string, plan: string) => string;
  callApi: (
    prompt: string,
    onStage: (stage: string) => void,
    onDelta: (event: { type: string; total?: string }) => void,
    model: ModelId,
    signal: AbortSignal,
  ) => Promise<BuildApiResult>;
  parseReply: (raw: string) => BuildPageResult;
  onStage: (stage: string) => void;
  onDelta: (event: { type: string; total?: string }) => void;
  onPlan: (brief: string) => void;
  onCorrection: () => void;
}

export interface BuildPipelineResult {
  ok: boolean;
  brief: string;
  page: BuildPageResult;
  error?: string;
}

export async function runBuildPipeline(options: BuildPipelineOptions): Promise<BuildPipelineResult> {
  let brief = options.brief;
  if (options.includePlan) {
    const planPrompt = options.planRules + "\n\n### USER IDEA ###\n" +
      options.text + options.hint + "\n### END USER IDEA ###";
    const plan = await options.callApi(
      planPrompt, options.onStage, options.onDelta, options.activeModel, options.signal,
    );
    if (plan.ok && plan.text) {
      brief = plan.text.replace(/```[\s\S]*?```/g, "").trim().slice(0, 1800);
      if (brief) options.onPlan(brief);
    }
  }

  let prompt = options.wrapPrompt(options.text, options.currentHtml, brief);
  if (prompt.length > 29900) prompt = options.wrapPrompt(options.text, options.currentHtml, "");
  const response = await options.callApi(
    prompt, options.onStage, options.onDelta, options.activeModel, options.signal,
  );
  if (!response.ok) {
    return { ok: false, brief, page: { html: "", say: "" }, error: response.msg || "تعذّر إكمال إنشاء الصفحة." };
  }

  let page = options.parseReply(response.text || "");
  if (!page.html) {
    options.onCorrection();
    const correctionPrompt = options.wrapPrompt(options.text, options.currentHtml, brief) +
      "\n\nIMPORTANT: your previous reply contained no valid HTML. Reply again with ONLY the complete page inside one ```html fenced code block.";
    if (correctionPrompt.length <= 29900) {
      const correction = await options.callApi(
        correctionPrompt, options.onStage, options.onDelta, options.activeModel, options.signal,
      );
      if (correction.ok) page = options.parseReply(correction.text || "");
    }
  }
  return { ok: true, brief, page };
}

export const paperBuildPipeline = Object.freeze({ run: runBuildPipeline });
