import { DEFAULT_MODEL_ID } from "./models";

const SETTINGS_KEY = "grok-playground.settings.v1";
const LOCAL_KEY = "grok-playground.apiKey.v1";
const SESSION_KEY = "grok-playground.apiKey.v1";

export type Settings = {
  modelSelection: string;
  customModelId: string;
  systemPrompt: string;
};

export type LoadedKey = {
  apiKey: string;
  remember: boolean;
  storageAvailable: boolean;
};

const DEFAULT_SETTINGS: Settings = {
  modelSelection: DEFAULT_MODEL_ID,
  customModelId: "",
  systemPrompt: "",
};

function canUseStorage(): boolean {
  return typeof localStorage !== "undefined" && typeof sessionStorage !== "undefined";
}

export function loadSettings(): Settings {
  if (!canUseStorage()) return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_SETTINGS };
    const record = parsed as Record<string, unknown>;
    return {
      modelSelection:
        typeof record.modelSelection === "string" && record.modelSelection.trim()
          ? record.modelSelection
          : DEFAULT_MODEL_ID,
      customModelId: typeof record.customModelId === "string" ? record.customModelId : "",
      systemPrompt: typeof record.systemPrompt === "string" ? record.systemPrompt : "",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): boolean {
  if (!canUseStorage()) return false;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadApiKey(): LoadedKey {
  if (!canUseStorage()) return { apiKey: "", remember: false, storageAvailable: false };
  try {
    const remembered = localStorage.getItem(LOCAL_KEY);
    if (remembered) return { apiKey: remembered, remember: true, storageAvailable: true };
    const session = sessionStorage.getItem(SESSION_KEY);
    if (session) return { apiKey: session, remember: false, storageAvailable: true };
    return { apiKey: "", remember: false, storageAvailable: true };
  } catch {
    return { apiKey: "", remember: false, storageAvailable: false };
  }
}

export function saveApiKey(apiKey: string, remember: boolean): boolean {
  if (!canUseStorage()) return false;
  try {
    if (!apiKey) {
      localStorage.removeItem(LOCAL_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return true;
    }
    if (remember) {
      localStorage.setItem(LOCAL_KEY, apiKey);
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, apiKey);
      localStorage.removeItem(LOCAL_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function forgetApiKey(): void {
  saveApiKey("", false);
}
