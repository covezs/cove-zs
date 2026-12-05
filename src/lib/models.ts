export const CUSTOM_MODEL = "__custom__";

export type ModelOption = {
  id: string;
  label: string;
  note: string;
};

/**
 * Public text model IDs from the xAI models catalog.
 * Image, video, and voice models are omitted because this playground only streams text chat.
 * A custom ID can be typed when the catalog moves on.
 */
export const MODELS: readonly ModelOption[] = [
  {
    id: "grok-4.7",
    label: "Grok 4.7",
    note: "Newest general model. Text and image input, text output.",
  },
  {
    id: "grok-4.6",
    label: "Grok 4.6",
    note: "Previous flagship. Text and image input, text output.",
  },
  {
    id: "grok-4.5",
    label: "Grok 4.5",
    note: "Strong general model with a 500k context window.",
  },
  {
    id: "grok-4.3",
    label: "Grok 4.3",
    note: "1M context window.",
  },
  {
    id: "grok-4.20-0309-reasoning",
    label: "Grok 4.20 reasoning",
    note: "March 2026 snapshot. Reasoning is always on.",
  },
  {
    id: "grok-4.20-0309-non-reasoning",
    label: "Grok 4.20",
    note: "March 2026 snapshot without a reasoning pass.",
  },
  {
    id: "grok-4.20-multi-agent-0309",
    label: "Grok 4.20 multi-agent",
    note: "Beta multi-agent model. Slower, and billed like other 4.20 models.",
  },
];

export const DEFAULT_MODEL_ID = MODELS[0]?.id ?? "grok-4.7";

export function findModel(id: string): ModelOption | undefined {
  return MODELS.find((model) => model.id === id);
}

export function resolveModelId(selection: string, customModelId: string): string {
  if (selection === CUSTOM_MODEL) return customModelId.trim();
  return selection.trim();
}

export function isCustomSelection(selection: string): boolean {
  return selection === CUSTOM_MODEL;
}
