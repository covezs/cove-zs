import { useEffect, useId, useState } from "react";
import { SOURCE_URL, XAI_CONSOLE_URL, XAI_MODELS_DOCS_URL } from "../lib/endpoint";
import { CUSTOM_MODEL, findModel, MODELS } from "../lib/models";

type SettingsPanelProps = {
  apiKey: string;
  remember: boolean;
  storageAvailable: boolean;
  modelSelection: string;
  customModelId: string;
  systemPrompt: string;
  modelError: string;
  open: boolean;
  narrow: boolean;
  onClose: () => void;
  onApiKey: (value: string) => void;
  onRemember: (value: boolean) => void;
  onForget: () => void;
  onModelSelection: (value: string) => void;
  onCustomModelId: (value: string) => void;
  onSystemPrompt: (value: string) => void;
};

export function SettingsPanel({
  apiKey,
  remember,
  storageAvailable,
  modelSelection,
  customModelId,
  systemPrompt,
  modelError,
  open,
  narrow,
  onClose,
  onApiKey,
  onRemember,
  onForget,
  onModelSelection,
  onCustomModelId,
  onSystemPrompt,
}: SettingsPanelProps) {
  const keyId = "api-key";
  const rememberId = useId();
  const modelId = useId();
  const customId = useId();
  const systemId = useId();
  const [showKey, setShowKey] = useState(false);
  const selected = findModel(modelSelection);
  const dialog = narrow && open;

  useEffect(() => {
    if (!dialog) return;
    document.getElementById(modelError ? modelId : keyId)?.focus();
  }, [dialog, keyId, modelError, modelId]);

  useEffect(() => {
    if (!dialog) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, onClose]);

  return (
    <aside
      id="settings"
      className={open ? "settings open" : "settings"}
      aria-label="Playground settings"
      role={dialog ? "dialog" : undefined}
      aria-modal={dialog ? true : undefined}
      inert={narrow && !open ? true : undefined}
    >
      <div className="settings-scroll">
        <div className="settings-heading">
          <div>
            <p className="eyebrow">xAI API</p>
            <h1>Grok Playground</h1>
          </div>
          <button type="button" className="text-button close-settings" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="lede">
          Your key stays in this browser. Chat requests go directly to <span className="host">api.x.ai</span> and
          nowhere else.
        </p>

        <label className="field" htmlFor={keyId}>
          <span>API key</span>
          <input
            id={keyId}
            name="xai-api-key"
            type={showKey ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            placeholder="xai-…"
            value={apiKey}
            onChange={(event) => onApiKey(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="text-button"
          aria-pressed={showKey}
          onClick={() => setShowKey((value) => !value)}
        >
          {showKey ? "Hide key" : "Show key"}
        </button>

        <label className="check" htmlFor={rememberId}>
          <input
            id={rememberId}
            type="checkbox"
            checked={remember}
            onChange={(event) => onRemember(event.target.checked)}
          />
          <span>Remember on this device</span>
        </label>
        <p className="hint">
          {remember
            ? "The key is in localStorage on this browser. Forget key removes it."
            : "The key is in sessionStorage for this tab, and in memory while the page is open. It is cleared when the tab closes."}
        </p>
        {storageAvailable ? null : (
          <p className="hint warning">
            This browser blocked site storage. The key will stay in memory until you reload the page.
          </p>
        )}
        <button type="button" className="text-button" onClick={onForget} disabled={!apiKey}>
          Forget key
        </button>

        <label className="field" htmlFor={modelId}>
          <span>Model</span>
          <select id={modelId} value={modelSelection} onChange={(event) => onModelSelection(event.target.value)}>
            {MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label}
              </option>
            ))}
            <option value={CUSTOM_MODEL}>Custom model ID</option>
          </select>
        </label>
        <p className="hint">{selected ? selected.note : "Type a model ID from the current xAI docs."}</p>
        {modelSelection === CUSTOM_MODEL ? (
          <label className="field" htmlFor={customId}>
            <span>Custom model ID</span>
            <input
              id={customId}
              value={customModelId}
              spellCheck={false}
              autoComplete="off"
              placeholder="grok-…"
              onChange={(event) => onCustomModelId(event.target.value)}
            />
          </label>
        ) : null}
        {modelError ? <p className="hint warning">{modelError}</p> : null}
        <p className="hint">
          If a model is retired or not enabled for your key, the reply shows the API error and you can switch.
        </p>

        <label className="field" htmlFor={systemId}>
          <span>System prompt</span>
          <textarea
            id={systemId}
            rows={3}
            value={systemPrompt}
            placeholder="Optional. Example: Answer in three short sentences."
            onChange={(event) => onSystemPrompt(event.target.value)}
          />
        </label>

        <ul className="docs">
          <li>
            <a href={XAI_CONSOLE_URL} target="_blank" rel="noreferrer noopener">
              Create a key
            </a>
          </li>
          <li>
            <a href={XAI_MODELS_DOCS_URL} target="_blank" rel="noreferrer noopener">
              Model catalog
            </a>
          </li>
          <li>
            <a href={SOURCE_URL} target="_blank" rel="noreferrer noopener">
              Source
            </a>
          </li>
        </ul>
      </div>
    </aside>
  );
}
