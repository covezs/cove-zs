import { useCallback, useEffect, useRef, useState } from "react";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";
import { SettingsPanel } from "./components/SettingsPanel";
import { buildOutboundMessages, streamChat } from "./lib/chat";
import { CUSTOM_MODEL, findModel, resolveModelId } from "./lib/models";
import { ChatApiError, isModelUnavailableMessage, type Usage } from "./lib/sse";
import { loadApiKey, loadSettings, saveApiKey, saveSettings } from "./lib/storage";
import type { TranscriptMessage } from "./lib/types";

function isAbort(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export function App() {
  const initialKey = useState(loadApiKey)[0];
  const initialSettings = useState(loadSettings)[0];
  const [apiKey, setApiKey] = useState(initialKey.apiKey);
  const [remember, setRemember] = useState(initialKey.remember);
  const [storageAvailable, setStorageAvailable] = useState(initialKey.storageAvailable);
  const knownOrCustom =
    Boolean(findModel(initialSettings.modelSelection)) || initialSettings.modelSelection === CUSTOM_MODEL;
  const [modelSelection, setModelSelection] = useState(knownOrCustom ? initialSettings.modelSelection : CUSTOM_MODEL);
  const [customModelId, setCustomModelId] = useState(
    knownOrCustom ? initialSettings.customModelId : initialSettings.modelSelection,
  );
  const [systemPrompt, setSystemPrompt] = useState(initialSettings.systemPrompt);
  const [modelError, setModelError] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef(0);
  const cancelFlushRef = useRef<() => void>(() => {});
  const transcriptRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 899px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setStorageAvailable(saveApiKey(apiKey, remember));
  }, [apiKey, remember]);

  useEffect(() => {
    saveSettings({ modelSelection, customModelId, systemPrompt });
  }, [modelSelection, customModelId, systemPrompt]);

  useEffect(() => {
    const scroller = transcriptRef.current;
    if (!scroller || !stickRef.current || messages.length === 0) return;
    scroller.scrollTop = scroller.scrollHeight;
  }, [messages, streaming]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const openSettings = useCallback(() => setSettingsOpen(true), []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const newChat = useCallback(() => {
    runRef.current += 1;
    cancelFlushRef.current();
    abortRef.current?.abort();
    setMessages([]);
    setStreaming(false);
    setStatus("");
  }, []);

  const send = useCallback(async () => {
    const text = draft.trim();
    const model = resolveModelId(modelSelection, customModelId);
    if (!text || streaming) return;
    if (!apiKey.trim()) {
      setSettingsOpen(true);
      return;
    }
    if (!model || /\s/.test(model)) {
      setModelError(model ? "Model IDs cannot contain spaces." : "Enter a model ID.");
      setSettingsOpen(true);
      return;
    }
    setModelError("");

    const myRun = ++runRef.current;
    const assistantId = crypto.randomUUID();
    const prior = messages.flatMap((message) =>
      message.role === "user" || (message.role === "assistant" && message.content.trim())
        ? [{ role: message.role, content: message.content }]
        : [],
    );
    const outbound = buildOutboundMessages(systemPrompt, [...prior, { role: "user", content: text }]);
    const userMessage: TranscriptMessage = { id: crypto.randomUUID(), role: "user", content: text };
    const assistantMessage: TranscriptMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      model,
      pending: true,
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);
    setDraft("");
    setStreaming(true);
    setStatus("Replying…");
    if (narrow) setSettingsOpen(false);

    const pending = { content: "", reasoning: "", usage: undefined as Usage | undefined };
    let frame = 0;
    const flush = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (runRef.current !== myRun) return;
      const content = pending.content;
      const reasoning = pending.reasoning;
      const usage = pending.usage;
      pending.content = "";
      pending.reasoning = "";
      pending.usage = undefined;
      if (!content && !reasoning && !usage) return;
      setMessages((current) =>
        current.map((message) => {
          if (message.id !== assistantId) return message;
          const next: TranscriptMessage = { ...message, content: message.content + content };
          if (reasoning) next.reasoning = `${message.reasoning ?? ""}${reasoning}`;
          if (usage) next.usage = usage;
          return next;
        }),
      );
    };
    cancelFlushRef.current = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pending.content = "";
      pending.reasoning = "";
      pending.usage = undefined;
    };
    const enqueue = (delta: { content?: string; reasoning?: string; usage?: Usage }) => {
      if (delta.content) pending.content += delta.content;
      if (delta.reasoning) pending.reasoning += delta.reasoning;
      if (delta.usage) pending.usage = delta.usage;
      if (frame) return;
      frame = requestAnimationFrame(flush);
    };

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamChat({
        apiKey: apiKey.trim(),
        model,
        messages: outbound,
        signal: controller.signal,
        onEvent: (event) => {
          if (runRef.current !== myRun) return;
          if (event.type === "error") {
            throw new ChatApiError(event.message, 0, isModelUnavailableMessage(event.message, 0));
          }
          if (event.type === "delta") enqueue(event);
        },
      });
      if (runRef.current !== myRun) return;
      flush();
      setMessages((current) =>
        current.map((message) => {
          if (message.id !== assistantId) return message;
          const empty = !message.content.trim() && !message.reasoning;
          return {
            ...message,
            pending: false,
            content: empty ? "The model returned an empty reply." : message.content,
          };
        }),
      );
      setStatus("Reply finished");
    } catch (error) {
      if (runRef.current !== myRun) return;
      flush();
      if (isAbort(error)) {
        setMessages((current) =>
          current.map((message) => {
            if (message.id !== assistantId) return message;
            const empty = !message.content && !message.reasoning;
            return {
              ...message,
              pending: false,
              stopped: true,
              content: empty ? "Stopped before a reply." : message.content,
            };
          }),
        );
        setStatus("Stopped");
        return;
      }
      const unavailable = error instanceof ChatApiError && error.modelUnavailable;
      const textError = error instanceof Error ? error.message : "Something went wrong before a reply arrived.";
      setMessages((current) => {
        const partial = current.find((message) => message.id === assistantId);
        const kept = current.map((message) =>
          message.id === assistantId ? { ...message, pending: false } : message,
        );
        const failure: TranscriptMessage = {
          id: crypto.randomUUID(),
          role: "error",
          content: textError,
          ...(unavailable ? { modelUnavailable: true } : {}),
        };
        if (partial && (partial.content.trim() || partial.reasoning)) return [...kept, failure];
        return kept.map((message) => (message.id === assistantId ? { ...failure, id: assistantId } : message));
      });
      setStatus("Reply failed");
      if (unavailable) setSettingsOpen(true);
    } finally {
      if (runRef.current === myRun) setStreaming(false);
    }
  }, [apiKey, customModelId, draft, messages, modelSelection, narrow, streaming, systemPrompt]);

  return (
    <div className={settingsOpen ? "app settings-open" : "app"}>
      {narrow && settingsOpen ? (
        <button type="button" className="backdrop" aria-label="Close settings" onClick={closeSettings} />
      ) : null}
      <SettingsPanel
        apiKey={apiKey}
        remember={remember}
        storageAvailable={storageAvailable}
        modelSelection={modelSelection}
        customModelId={customModelId}
        systemPrompt={systemPrompt}
        modelError={modelError}
        open={settingsOpen || !narrow}
        narrow={narrow}
        onClose={closeSettings}
        onApiKey={setApiKey}
        onRemember={setRemember}
        onForget={() => {
          setApiKey("");
          setRemember(false);
        }}
        onModelSelection={(value) => {
          setModelSelection(value);
          setModelError("");
        }}
        onCustomModelId={(value) => {
          setCustomModelId(value);
          setModelError("");
        }}
        onSystemPrompt={setSystemPrompt}
      />
      <main className="stage">
        <header className="topbar">
          <button
            type="button"
            className="menu-button"
            aria-expanded={settingsOpen}
            aria-controls="settings"
            onClick={() => setSettingsOpen((open) => !open)}
          >
            Settings
          </button>
          <div className="topbar-title">
            <p className="brand">Grok Playground</p>
            <p className="brand-sub">{resolveModelId(modelSelection, customModelId) || "Choose a model"}</p>
          </div>
          <button type="button" className="text-button" onClick={newChat} disabled={messages.length === 0 && !streaming}>
            New chat
          </button>
        </header>
        <p className="sr-only" role="status" aria-live="polite">
          {status}
        </p>
        <div
          className="transcript"
          ref={transcriptRef}
          onScroll={(event) => {
            const element = event.currentTarget;
            stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 96;
          }}
        >
          <MessageList
            messages={messages}
            hasKey={apiKey.trim().length > 0}
            onOpenSettings={openSettings}
            onPickStarter={(text) => {
              setDraft(text);
              document.getElementById("composer-input")?.focus();
            }}
          />
        </div>
        <Composer
          value={draft}
          streaming={streaming}
          needsKey={!apiKey.trim()}
          onChange={setDraft}
          onSend={() => void send()}
          onStop={stop}
        />
      </main>
    </div>
  );
}
