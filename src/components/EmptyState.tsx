import { XAI_CONSOLE_URL } from "../lib/endpoint";

const STARTERS = [
  "Explain, in a few sentences, how a streaming chat reply arrives in the browser.",
  "Write a haiku about a browser tab that keeps a secret to itself.",
  "Name one bug risk in this function: function total(items) { return items.reduce((sum, item) => sum + item.price, 0) }",
];

type EmptyStateProps = {
  hasKey: boolean;
  onOpenSettings: () => void;
  onPickStarter: (text: string) => void;
};

export function EmptyState({ hasKey, onOpenSettings, onPickStarter }: EmptyStateProps) {
  return (
    <div className="empty">
      <p className="eyebrow">Browser playground</p>
      <h2>Talk to Grok without handing your key to this site.</h2>
      <ol className="steps">
        <li>
          <span>
            Create an API key at{" "}
            <a href={XAI_CONSOLE_URL} target="_blank" rel="noreferrer noopener">
              console.x.ai
            </a>
            .
          </span>
        </li>
        <li>
          <span>Paste the key here. It stays in this browser, in memory and either session or local storage.</span>
        </li>
        <li>
          <span>Pick a model and send a message. The browser calls api.x.ai directly.</span>
        </li>
      </ol>
      {hasKey ? null : (
        <button
          type="button"
          className="primary"
          onClick={() => {
            onOpenSettings();
            window.setTimeout(() => document.getElementById("api-key")?.focus(), 50);
          }}
        >
          Add API key
        </button>
      )}
      <div className="starters">
        <p>Or start from a prompt</p>
        <ul>
          {STARTERS.map((starter) => (
            <li key={starter}>
              <button type="button" onClick={() => onPickStarter(starter)}>
                {starter}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
