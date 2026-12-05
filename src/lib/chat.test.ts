import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildOutboundMessages } from "./chat";
import { XAI_CHAT_COMPLETIONS_URL } from "./endpoint";

describe("buildOutboundMessages", () => {
  it("drops a blank system prompt and keeps the dialogue", () => {
    expect(
      buildOutboundMessages("  ", [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi" },
      ]),
    ).toEqual([
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Hi" },
    ]);
  });

  it("includes a trimmed system prompt first", () => {
    expect(buildOutboundMessages(" Be brief ", [{ role: "user", content: "Hi" }])).toEqual([
      { role: "system", content: "Be brief" },
      { role: "user", content: "Hi" },
    ]);
  });
});

describe("network destinations", () => {
  it("sends chat only to the official xAI endpoint", () => {
    expect(XAI_CHAT_COMPLETIONS_URL).toBe("https://api.x.ai/v1/chat/completions");
  });

  it("does not reference any other host from the app source", () => {
    const allowed = [
      "https://api.x.ai",
      "https://console.x.ai",
      "https://docs.x.ai",
      "https://github.com/covezs/cove-zs",
    ];
    const urls = sourceFiles("src")
      .flatMap((file) => readFileSync(file, "utf8").match(/https?:\/\/[^\s"'`)<>]+/g) ?? [])
      .map((url) => url.replace(/[.,]+$/, ""));
    const unexpected = urls.filter((url) => !allowed.some((prefix) => url.startsWith(prefix)));
    expect(unexpected).toEqual([]);
  });
});

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path));
    else if (/\.(ts|tsx|css|html)$/.test(path) && !path.endsWith(".test.ts")) found.push(path);
  }
  return found;
}
