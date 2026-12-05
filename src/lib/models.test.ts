import { describe, expect, it } from "vitest";
import { CUSTOM_MODEL, DEFAULT_MODEL_ID, MODELS, resolveModelId } from "./models";

describe("models", () => {
  it("lists current public text model ids and resolves a custom id", () => {
    expect(MODELS.map((model) => model.id)).toContain("grok-4.7");
    expect(DEFAULT_MODEL_ID).toBe("grok-4.7");
    expect(resolveModelId("grok-4.3", "ignored")).toBe("grok-4.3");
    expect(resolveModelId(CUSTOM_MODEL, "  grok-next  ")).toBe("grok-next");
  });
});
