import { memo, useEffect, useState } from "react";
import { renderMarkdown } from "../lib/markdown";
import type { TranscriptMessage } from "../lib/types";
import { EmptyState } from "./EmptyState";

type MessageListProps = {
  messages: readonly TranscriptMessage[];
  hasKey: boolean;
  onOpenSettings: () => void;
  onPickStarter: (text: string) => void;
};

export function MessageList({ messages, hasKey, onOpenSettings, onPickStarter }: MessageListProps) {
  if (messages.length === 0) {
    return <EmptyState hasKey={hasKey} onOpenSettings={onOpenSettings} onPickStarter={onPickStarter} />;
  }
  return (
    <ol className="messages">
      {messages.map((message) => (
        <MessageView key={message.id} message={message} onOpenSettings={onOpenSettings} />
      ))}
    </ol>
  );
}

const MessageView = memo(function MessageView({
  message,
  onOpenSettings,
}: {
  message: TranscriptMessage;
  onOpenSettings: () => void;
}) {
  if (message.role === "user") {
    return (
      <li className="message user">
        <p className="who">You</p>
        <div className="plain">{message.content}</div>
      </li>
    );
  }

  if (message.role === "error") {
    return (
      <li className="message error" role="alert">
        <p className="who">{message.modelUnavailable ? "Model unavailable" : "Request failed"}</p>
        <div className="plain">{message.content}</div>
        {message.modelUnavailable ? (
          <button type="button" className="text-button" onClick={onOpenSettings}>
            Choose another model
          </button>
        ) : null}
      </li>
    );
  }

  const waiting = message.pending && !message.content && !message.reasoning;
  return (
    <li className="message assistant">
      <div className="who-row">
        <p className="who">Grok</p>
        {message.model ? <span className="model-chip">{message.model}</span> : null}
      </div>
      {message.reasoning && message.pending ? <p className="reasoning-live">{message.reasoning}</p> : null}
      {message.reasoning && !message.pending ? (
        <details className="reasoning">
          <summary>Reasoning summary</summary>
          <p>{message.reasoning}</p>
        </details>
      ) : null}
      {waiting ? <p className="waiting">Thinking…</p> : null}
      {message.content ? (
        message.pending ? (
          <div className="plain streaming">{message.content}</div>
        ) : (
          <Markdown content={message.content} />
        )
      ) : null}
      <MessageMeta message={message} />
    </li>
  );
});

function Markdown({ content }: { content: string }) {
  const html = renderMarkdown(content);
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

function MessageMeta({ message }: { message: TranscriptMessage }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (message.pending) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const usage = message.usage;
  return (
    <div className="meta">
      {message.stopped ? <span>Stopped</span> : null}
      {usage ? (
        <span>
          {usage.promptTokens} in · {usage.completionTokens} out
        </span>
      ) : null}
      {message.content ? (
        <button type="button" className="text-button" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </button>
      ) : null}
    </div>
  );
}
