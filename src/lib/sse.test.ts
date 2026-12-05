import { describe, expect, it } from "vitest";
import {
  drainSseBuffer,
  errorFromResponse,
  isModelUnavailableMessage,
  messageFromErrorBody,
  parseSseBlock,
} from "./sse";

describe("parseSseBlock", () => {
  it("reads content and reasoning deltas", () => {
    const reasoning = parseSseBlock(
      'data: {"choices":[{"delta":{"reasoning_content":"The","role":"assistant"}}]}',
    );
    const content = parseSseBlock(
      'data: {"choices":[{"delta":{"content":"Hi"}}],"usage":{"prompt_tokens":3,"completion_tokens":1}}',
    );
    expect(reasoning).toEqual({ type: "delta", reasoning: "The" });
    expect(content).toEqual({
      type: "delta",
      content: "Hi",
      usage: { promptTokens: 3, completionTokens: 1 },
    });
  });

  it("recognizes the done sentinel and a usage-only chunk", () => {
    expect(parseSseBlock("data: [DONE]")).toEqual({ type: "done" });
    expect(parseSseBlock('data: {"choices":[],"usage":{"prompt_tokens":8,"completion_tokens":5}}')).toEqual({
      type: "delta",
      usage: { promptTokens: 8, completionTokens: 5 },
    });
  });

  it("surfaces stream errors", () => {
    expect(parseSseBlock('data: {"code":"not-found","error":"The model grok-old does not exist"}')).toEqual({
      type: "error",
      message: "The model grok-old does not exist",
    });
  });
});

describe("drainSseBuffer", () => {
  it("keeps a partial frame for the next read", () => {
    const first = drainSseBuffer('data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"cho');
    expect(first.events).toEqual([{ type: "delta", content: "Hel" }]);
    const second = drainSseBuffer(`${first.rest}ices":[{"delta":{"content":"lo"}}]}\n\ndata: [DONE]\n\n`);
    expect(second.events).toEqual([{ type: "delta", content: "lo" }, { type: "done" }]);
    expect(second.rest).toBe("");
  });
});

describe("error bodies", () => {
  it("reads the string error shape used by the API", () => {
    const body = '{"code":"invalid-argument","error":"Incorrect API key provided. You can obtain an API key from https://console.x.ai."}';
    expect(messageFromErrorBody(body, 400)).toContain("Incorrect API key");
    const error = errorFromResponse(
      404,
      '{"code":"not-found","error":"The model grok-retired does not exist or your team does not have access to it."}',
    );
    expect(error.modelUnavailable).toBe(true);
    expect(error.message).toContain("grok-retired");
  });

  it("reads a nested message and flags model failures", () => {
    expect(messageFromErrorBody('{"error":{"message":"Model not found"}}', 400)).toBe("Model not found");
    expect(isModelUnavailableMessage("The model grok-x does not exist", 400)).toBe(true);
    expect(isModelUnavailableMessage("Incorrect API key provided.", 400)).toBe(false);
  });
});
