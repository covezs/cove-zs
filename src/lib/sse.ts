export type Usage = {
  promptTokens: number;
  completionTokens: number;
};

export type SseEvent =
  | { type: "done" }
  | { type: "delta"; content?: string; reasoning?: string; usage?: Usage }
  | { type: "error"; message: string };

export class ChatApiError extends Error {
  readonly status: number;
  readonly modelUnavailable: boolean;

  constructor(message: string, status: number, modelUnavailable: boolean) {
    super(message);
    this.name = "ChatApiError";
    this.status = status;
    this.modelUnavailable = modelUnavailable;
  }
}

const MODEL_UNAVAILABLE =
  /does not exist|unknown model|model.{0,40}not found|invalid model|not available|no access to it|is retired|has been retired/i;

export function isModelUnavailableMessage(message: string, status: number): boolean {
  return status === 404 || MODEL_UNAVAILABLE.test(message);
}

export function messageFromErrorBody(body: string, status: number): string {
  const trimmed = body.trim();
  if (!trimmed) return `The request failed (${status}).`;
  try {
    const json: unknown = JSON.parse(trimmed);
    if (!json || typeof json !== "object") return trimmed.slice(0, 500);
    const record = json as Record<string, unknown>;
    if (typeof record.error === "string" && record.error.trim()) return record.error.trim();
    if (record.error && typeof record.error === "object") {
      const nested = record.error as Record<string, unknown>;
      if (typeof nested.message === "string" && nested.message.trim()) return nested.message.trim();
    }
    if (typeof record.message === "string" && record.message.trim()) return record.message.trim();
    return trimmed.slice(0, 500);
  } catch {
    return trimmed.slice(0, 500);
  }
}

export function errorFromResponse(status: number, body: string): ChatApiError {
  const message = messageFromErrorBody(body, status);
  return new ChatApiError(message, status, isModelUnavailableMessage(message, status));
}

function readUsage(value: unknown): Usage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const usage = value as Record<string, unknown>;
  const prompt = usage.prompt_tokens;
  const completion = usage.completion_tokens;
  if (typeof prompt !== "number" && typeof completion !== "number") return undefined;
  return {
    promptTokens: typeof prompt === "number" ? prompt : 0,
    completionTokens: typeof completion === "number" ? completion : 0,
  };
}

export function parseSseBlock(block: string): SseEvent | null {
  const dataLines: string[] = [];
  for (const rawLine of block.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;
    dataLines.push(line.slice(5).trimStart());
  }
  if (dataLines.length === 0) return null;
  const data = dataLines.join("\n").trim();
  if (!data) return null;
  if (data === "[DONE]") return { type: "done" };

  let json: unknown;
  try {
    json = JSON.parse(data);
  } catch {
    return { type: "error", message: "The stream returned a line that was not valid JSON." };
  }
  if (!json || typeof json !== "object") return null;
  const record = json as Record<string, unknown>;

  if (typeof record.error === "string" && record.error.trim()) {
    return { type: "error", message: record.error.trim() };
  }
  if (record.error && typeof record.error === "object") {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.message === "string" && nested.message.trim()) {
      return { type: "error", message: nested.message.trim() };
    }
  }

  const usage = readUsage(record.usage);
  const choices = Array.isArray(record.choices) ? record.choices : [];
  const choice = choices[0];
  if (!choice || typeof choice !== "object") {
    if (usage) return { type: "delta", usage };
    return null;
  }
  const choiceRecord = choice as Record<string, unknown>;
  const delta =
    choiceRecord.delta && typeof choiceRecord.delta === "object"
      ? (choiceRecord.delta as Record<string, unknown>)
      : {};
  const content = typeof delta.content === "string" ? delta.content : undefined;
  const reasoning = typeof delta.reasoning_content === "string" ? delta.reasoning_content : undefined;
  if (!content && !reasoning && !usage) return null;
  return {
    type: "delta",
    ...(content !== undefined ? { content } : {}),
    ...(reasoning !== undefined ? { reasoning } : {}),
    ...(usage !== undefined ? { usage } : {}),
  };
}

export function drainSseBuffer(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const events: SseEvent[] = [];
  let rest = normalized;
  let splitAt = rest.indexOf("\n\n");
  while (splitAt !== -1) {
    const block = rest.slice(0, splitAt);
    rest = rest.slice(splitAt + 2);
    const event = parseSseBlock(block);
    if (event) events.push(event);
    splitAt = rest.indexOf("\n\n");
  }
  return { events, rest };
}
