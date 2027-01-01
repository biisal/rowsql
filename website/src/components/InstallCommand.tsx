import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/Icons";

interface InstallCommandProps {
  command: string;
  block?: boolean;
  className?: string;
}

export function InstallCommand({
  command,
  block = false,
  className = "",
}: InstallCommandProps) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    if (manualCopy) {
      textareaRef.current?.focus({ preventScroll: true });
      textareaRef.current?.select();
    }
  }, [manualCopy]);

  const copyCommandToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      setManualCopy(true);
      return;
    }
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  if (manualCopy) {
    return (
      <label className="install-manual">
        Copy this command manually
        <textarea
          ref={textareaRef}
          value={command}
          readOnly
          rows={2}
          spellCheck={false}
        />
      </label>
    );
  }

  return (
    <button
      type="button"
      onClick={copyCommandToClipboard}
      data-copied={copied}
      aria-label={`Copy: ${command}`}
      className={`install${block ? " block" : ""}${className ? ` ${className}` : ""}`}
    >
      <code>
        <span className="p" aria-hidden="true">
          $
        </span>
        {command.split(" ").map((token, index) => (
          <span key={`${token}-${index}`}>
            {index > 0 ? " " : null}
            <span className={token.length <= 30 ? "tok" : undefined}>
              {token}
            </span>
          </span>
        ))}
      </code>
      <span className="install-copy" aria-hidden="true">
        <CopyIcon className="is-copy" size={16} />
        <CheckIcon className="is-check" size={16} />
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}
