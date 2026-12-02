"use client";

import { useEffect } from "react";
import { initializeLanguage } from "@/client/i18n";
import { paperAIClient } from "@/client/ai-client";
import { paperPageParser } from "@/client/page-parser";
import { paperThinking } from "@/client/thinking";
import { paperPreview } from "@/client/preview";
import { paperChatMarkdown } from "@/client/chat-markdown";
import { paperChatTurn } from "@/client/chat-turn";
import { paperChatRenderer } from "@/client/chat-render";
import { paperChatMessages } from "@/client/chat-messages";
import { paperChatView } from "@/client/chat-view";
import { paperChatFeedbackUI } from "@/client/chat-feedback-ui";
import { paperChatHistory } from "@/client/chat-history";
import { paperProjectVersions } from "@/client/project-versions";
import { paperProjects } from "@/client/projects";
import { paperBuildPipeline } from "@/client/build-pipeline";
import { paperPrompts } from "@/client/prompts";
import { paperSessionStore } from "@/client/session-store";
import DialogLayer from "./DialogLayer";
import StudioView from "./StudioView";
import WorkspaceHeader from "./WorkspaceHeader";
import BuilderView from "./BuilderView";
import ChatView from "./ChatView";
import LibraryView from "./LibraryView";

declare global {
  interface Window {
    __paperLegacyBootPromise?: Promise<void>;
    PaperAIClient: typeof paperAIClient;
    PaperPageParser?: typeof paperPageParser;
    PaperThinking: typeof paperThinking;
    PaperPreview: typeof paperPreview;
    PaperChatMarkdown: typeof paperChatMarkdown;
    PaperChatTurn: typeof paperChatTurn;
    PaperChatRenderer: typeof paperChatRenderer;
    PaperChatMessages: typeof paperChatMessages;
    PaperChatView: typeof paperChatView;
    PaperChatFeedbackUI: typeof paperChatFeedbackUI;
    PaperChatHistory: typeof paperChatHistory;
    PaperProjectVersions: typeof paperProjectVersions;
    PaperProjects: typeof paperProjects;
    PaperBuildPipeline: typeof paperBuildPipeline;
    PaperPrompts: typeof paperPrompts;
    PaperSessionStore: typeof paperSessionStore;
  }
}

export default function LegacyWorkspace() {
  useEffect(() => {
    initializeLanguage();
    if (!window.__paperLegacyBootPromise) {
      window.__paperLegacyBootPromise = (async () => {
        window.PaperAIClient = paperAIClient;
        window.PaperPageParser = paperPageParser;
        window.PaperThinking = paperThinking;
        window.PaperPreview = paperPreview;
        window.PaperChatMarkdown = paperChatMarkdown;
        window.PaperChatTurn = paperChatTurn;
        window.PaperChatRenderer = paperChatRenderer;
        window.PaperChatMessages = paperChatMessages;
        window.PaperChatView = paperChatView;
        window.PaperChatFeedbackUI = paperChatFeedbackUI;
        window.PaperChatHistory = paperChatHistory;
        window.PaperProjectVersions = paperProjectVersions;
        window.PaperProjects = paperProjects;
        window.PaperBuildPipeline = paperBuildPipeline;
        window.PaperPrompts = paperPrompts;
        window.PaperSessionStore = paperSessionStore;
        await import("@/client/legacy");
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
        <DialogLayer><StudioView /></DialogLayer>
      </div>
    </div>
  );
}
