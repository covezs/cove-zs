import { useEffect, useRef } from "react";

type ComposerProps = {
  value: string;
  streaming: boolean;
  needsKey: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
};

export function Composer({ value, streaming, needsKey, onChange, onSend, onStop }: ComposerProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = "0px";
    field.style.height = `${Math.min(field.scrollHeight, 180)}px`;
  }, [value]);

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (!streaming) onSend();
      }}
    >
      <label className="sr-only" htmlFor="composer-input">
        Message
      </label>
      <textarea
        ref={ref}
        id="composer-input"
        rows={1}
        value={value}
        placeholder={needsKey ? "Add your API key to start" : "Message Grok"}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            if (!streaming) onSend();
          }
        }}
      />
      {streaming ? (
        <button type="button" className="send stop" onClick={onStop}>
          Stop
        </button>
      ) : (
        <button type="submit" className="send" disabled={!value.trim()}>
          Send
        </button>
      )}
      <p className="composer-hint">Enter to send · Shift+Enter for a new line. This chat is cleared on refresh.</p>
    </form>
  );
}
