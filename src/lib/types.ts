import type { Usage } from "./sse";

export type TranscriptMessage = {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  reasoning?: string;
  model?: string;
  usage?: Usage;
  pending?: boolean;
  stopped?: boolean;
  modelUnavailable?: boolean;
};
