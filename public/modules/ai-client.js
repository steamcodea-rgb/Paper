(() => {
  "use strict";
  function normalizeReasoning(source) {
    if (!source || typeof source !== "object") return "";
    for (const value of [source.reasoning, source.reasoning_content, source.thinking, source.thought]) {
      if (typeof value === "string" && value.trim()) return value;
    }
    const details = source.reasoning_details;
    if (Array.isArray(details)) return details.map((item) => typeof item === "string" ? item : (item?.text || item?.content || "")).filter(Boolean).join("\n");
    return typeof details === "string" ? details : "";
  }

  async function readModelStream(response, onStage, onDelta) {
    let answer = "", reasoning = "", firstEvent = false, reasoningStarted = false, answerStarted = false;
    const emit = (type, piece) => {
      if (typeof piece !== "string" || !piece) return;
      if (!firstEvent) { firstEvent = true; onStage?.("first_token"); }
      if (type === "reasoning") {
        reasoning += piece;
        if (!reasoningStarted) { reasoningStarted = true; onStage?.("reasoning"); }
        onDelta?.({ type: "reasoning", text: piece, total: reasoning });
      } else {
        answer += piece;
        if (!answerStarted) { answerStarted = true; onStage?.("answer_start"); }
        onStage?.("streaming");
        onDelta?.({ type: "content", text: piece, total: answer });
      }
    };
    if (!response.body?.getReader) {
      const data = await response.json().catch(() => ({}));
      const message = data?.choices?.[0]?.message || {};
      const content = message.content;
      emit("reasoning", normalizeReasoning(message));
      emit("content", Array.isArray(content) ? content.map((x) => typeof x === "string" ? x : x?.text || "").join("") : (typeof content === "string" ? content : ""));
      onStage?.("completed");
      return { text: answer, reasoning };
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = "", dataLines = [];
    const emitEvent = () => {
      if (!dataLines.length) return;
      const raw = dataLines.join("\n").trim(); dataLines = [];
      if (!raw || raw === "[DONE]") return;
      let item; try { item = JSON.parse(raw); } catch { return; }
      if (item?.error) throw new Error("The model request failed.");
      const delta = item?.choices?.[0]?.delta || {};
      const content = typeof delta.content === "string" ? delta.content
        : Array.isArray(delta.content) ? delta.content.map((x) => typeof x === "string" ? x : x?.text || "").join("") : "";
      emit("reasoning", normalizeReasoning(delta));
      emit("content", content);
    };
    const processLine = (line) => {
      if (line === "") { emitEvent(); return; }
      if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    };
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r\n|\r|\n/); buffer = lines.pop() || "";
        for (const line of lines) processLine(line);
      }
      buffer += decoder.decode(); if (buffer) processLine(buffer); emitEvent();
    } finally { reader.releaseLock(); }
    if (answer.includes("<mm:think>")) {
      const blocks = [...answer.matchAll(/<mm:think>([\s\S]*?)<\/mm:think>/gi)];
      if (blocks.length) {
        reasoning = [reasoning, ...blocks.map((match) => match[1].trim()).filter(Boolean)].filter(Boolean).join("\n\n");
        answer = answer.replace(/<mm:think>[\s\S]*?<\/mm:think>/gi, "").trim();
        if (reasoning) onDelta?.({ type: "reasoning", text: reasoning, total: reasoning });
      }
    }
    onStage?.("completed");
    return { text: answer, reasoning };
  }

  async function callApi({ prompt, onRetry, key, sessionId, onSession, onStage, onDelta, model, signal }) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        onStage?.("sending");
        const timeout = AbortSignal.timeout(300000);
        const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
          body: JSON.stringify({ prompt, sessionId: sessionId || null, model: model || "gpt-6" }),
          signal: requestSignal,
        });
        onStage?.("waiting");
        const type = response.headers.get("content-type") || "";
        if (!response.ok) {
          let detail = "تعذّر تنفيذ الطلب.";
          if (type.includes("application/json")) {
            const data = await response.json().catch(() => ({}));
            detail = data?.error || data?.message || detail;
          }
          const error = new Error(String(detail).slice(0, 300));
          error.status = response.status;
          error.failureType = response.status >= 500 ? "provider" : "request";
          throw error;
        }
        let answer = "", reasoning = "";
        if (type.includes("text/event-stream")) {
          const streamed = await readModelStream(response, onStage, onDelta);
          answer = streamed.text; reasoning = streamed.reasoning;
        } else {
          const data = await response.json().catch(() => ({}));
          if (data?.success === false) throw new Error(data?.error || "فشل مزود الذكاء الاصطناعي.");
          const message = data?.choices?.[0]?.message || data?.message || {};
          reasoning = normalizeReasoning(message) || (typeof data?.result?.think === "string" ? data.result.think : "");
          answer = data?.result?.message || data?.response || data?.text || message.content || "";
          if (reasoning) {
            onStage?.("first_token"); onStage?.("reasoning");
            onDelta?.({ type: "reasoning", text: reasoning, total: reasoning });
          }
          if (typeof answer === "string" && answer) {
            onStage?.("first_token"); onStage?.("answer_start"); onStage?.("streaming");
            onDelta?.({ type: "content", text: answer, total: answer });
          }
          if (key && data?.sessionId) onSession?.(data.sessionId);
          onStage?.("completed");
        }
        if (typeof answer === "string" && answer.trim()) {
          onStage?.("parsed");
          return { ok: true, text: answer, reasoning };
        }
        throw new Error("أعاد مزود الذكاء الاصطناعي استجابة فارغة.");
      } catch (error) {
        const status = error?.status || 0, detail = String(error?.message || "");
        if (signal?.aborted || error?.name === "AbortError") return { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" };
        if (attempt === 0 && (status === 429 || status >= 500 || error instanceof TypeError)) {
          onRetry?.("تعذّر إكمال الطلب، تجري إعادة المحاولة..."); continue;
        }
        onStage?.("failed");
        if (status === 401 || status === 403) return { ok: false, msg: "رفض الخادم الطلب أو لم يسمح به.", failureType: "provider" };
        if (status === 429) return { ok: false, msg: "الخدمة مشغولة مؤقتاً. أعد المحاولة بعد قليل.", failureType: "provider" };
        if (status === 400) return { ok: false, msg: "الطلب غير صالح: " + detail.slice(0, 220), failureType: "provider" };
        if (status === 503) return { ok: false, msg: detail || "الخدمة غير متاحة مؤقتاً.", failureType: "provider" };
        if (error?.name === "TimeoutError") return { ok: false, msg: "انتهت مهلة الاتصال بعد 300 ثانية.", failureType: "connection" };
        if (error?.name === "AbortError") return { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" };
        if (error instanceof TypeError) return { ok: false, msg: "تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.", failureType: "connection" };
        return { ok: false, msg: "فشل طلب النموذج: " + detail.slice(0, 220), failureType: error?.failureType || "provider" };
      }
    }
    onStage?.("failed");
    return { ok: false, msg: "تعذّر إكمال الطلب بعد إعادة المحاولة." };
  }
  window.PaperAIClient = Object.freeze({ callApi });
})();
