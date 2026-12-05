import { XAI_CHAT_COMPLETIONS_URL } from "./endpoint";
import { drainSseBuffer, errorFromResponse, type SseEvent, type Usage } from "./sse";

export type ChatRole = "system" | "user" | "assistant";

export type OutboundMessage = {
  role: ChatRole;
  content: string;
};

export type StreamDelta = {
  content?: string;
  reasoning?: string;
  usage?: Usage;
};

type StreamOptions = {
  apiKey: string;
  model: string;
  messages: readonly OutboundMessage[];
  signal: AbortSignal;
  onEvent: (event: SseEvent) => void;
};

function contentTypeOf(response: Response): string {
  return response.headers.get("content-type") ?? "";
}

async function emitJsonCompletion(response: Response, onEvent: (event: SseEvent) => void): Promise<void> {
  const json: unknown = await response.json();
  if (!json || typeof json !== "object") {
    throw errorFromResponse(response.status, "The API returned an empty response.");
  }
  const record = json as Record<string, unknown>;
  if (typeof record.error === "string") {
    throw errorFromResponse(response.status, JSON.stringify(json));
  }
  const choices = Array.isArray(record.choices) ? record.choices : [];
  const choice = choices[0];
  const message =
    choice && typeof choice === "object"
      ? ((choice as Record<string, unknown>).message as Record<string, unknown> | undefined)
      : undefined;
  const content = message && typeof message.content === "string" ? message.content : undefined;
  const reasoning =
    message && typeof message.reasoning_content === "string" ? message.reasoning_content : undefined;
  const usage =
    record.usage && typeof record.usage === "object"
      ? {
          promptTokens:
            typeof (record.usage as Record<string, unknown>).prompt_tokens === "number"
              ? ((record.usage as Record<string, unknown>).prompt_tokens as number)
              : 0,
          completionTokens:
            typeof (record.usage as Record<string, unknown>).completion_tokens === "number"
              ? ((record.usage as Record<string, unknown>).completion_tokens as number)
              : 0,
        }
      : undefined;
  if (content || reasoning || usage) {
    onEvent({
      type: "delta",
      ...(content !== undefined ? { content } : {}),
      ...(reasoning !== undefined ? { reasoning } : {}),
      ...(usage !== undefined ? { usage } : {}),
    });
  }
  onEvent({ type: "done" });
}

export async function streamChat({ apiKey, model, messages, signal, onEvent }: StreamOptions): Promise<void> {
  let response: Response;
  try {
    response = await fetch(XAI_CHAT_COMPLETIONS_URL, {
      method: "POST",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        stream_options: { include_usage: true },
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error("The browser could not reach api.x.ai. Check your connection and try again.");
  }

  if (!response.ok) {
    throw errorFromResponse(response.status, await response.text());
  }

  const type = contentTypeOf(response);
  if (type.includes("application/json")) {
    await emitJsonCompletion(response, onEvent);
    return;
  }

  if (!response.body) {
    throw new Error("The API accepted the request but did not return a stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const drained = drainSseBuffer(buffer);
      buffer = drained.rest;
      for (const event of drained.events) onEvent(event);
    }
    buffer += decoder.decode();
    const tail = buffer.trim();
    if (tail) {
      const drained = drainSseBuffer(`${tail}\n\n`);
      for (const event of drained.events) onEvent(event);
    }
  } finally {
    reader.releaseLock();
  }
}

export function buildOutboundMessages(systemPrompt: string, turns: readonly { role: "user" | "assistant"; content: string }[]): OutboundMessage[] {
  const messages: OutboundMessage[] = [];
  const system = systemPrompt.trim();
  if (system) messages.push({ role: "system", content: system });
  for (const turn of turns) {
    if (!turn.content.trim() && turn.role === "assistant") continue;
    messages.push({ role: turn.role, content: turn.content });
  }
  return messages;
}
