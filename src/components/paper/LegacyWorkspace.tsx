"use client";

import { useEffect } from "react";
import { paperAIClient } from "@/client/ai-client";
import { overlaysBefore, overlaysAfter } from "./legacy-markup";
import StudioView from "./StudioView";
import WorkspaceHeader from "./WorkspaceHeader";
import BuilderView from "./BuilderView";
import ChatView from "./ChatView";
import LibraryView from "./LibraryView";

declare global {
  interface Window {
    __paperLegacyBootPromise?: Promise<void>;
    PaperAIClient?: typeof paperAIClient;
  }
}

function loadScript(src: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing?.dataset.loaded === "true") {
      resolve();
      return;
    }
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Paper script failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = false;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => reject(new Error("Paper script failed to load."));
    document.body.appendChild(script);
  });
}

export default function LegacyWorkspace() {
  useEffect(() => {
    if (!window.__paperLegacyBootPromise) {
      window.__paperLegacyBootPromise = (async () => {
        window.PaperAIClient = paperAIClient;
        await loadScript("/legacy.js", "paper-legacy-app");
      })();
      window.__paperLegacyBootPromise.catch(() => {
        window.__paperLegacyBootPromise = undefined;
      });
    }
  }, []);

  return (
    <div id="paper-app-root" className="paper-legacy-root">
      <div className="wrap">
        <WorkspaceHeader />
        <BuilderView />
        <ChatView />
        <LibraryView />
        <div className="legacy-content" dangerouslySetInnerHTML={{ __html: overlaysBefore }} />
        <StudioView />
        <div className="legacy-content" dangerouslySetInnerHTML={{ __html: overlaysAfter }} />
      </div>
    </div>
  );
}
