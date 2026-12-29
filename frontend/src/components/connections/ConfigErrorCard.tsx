import { Button } from "@/components/ui/button";

interface ConfigErrorCardProps {
  configError: string;
  configMissing: boolean;
  configPath: string | null;
  isResetting: boolean;
  isRetrying: boolean;
  onReset: () => void;
  onRetry: () => void;
}

export function ConfigErrorCard({
  configError,
  configMissing,
  configPath,
  isResetting,
  isRetrying,
  onReset,
  onRetry,
}: ConfigErrorCardProps) {
  const title = configMissing ? "Config file not found" : "Invalid config.json";
  const guidance = configMissing
    ? "Create a fresh config.json to start saving connections, or restore the file and retry."
    : "Back up the existing file with a timestamp and create a fresh config.json, or fix the file and retry.";
  const actionLabel = configMissing
    ? isResetting
      ? "Creating..."
      : "Create New Config"
    : isResetting
      ? "Backing up..."
      : "Backup & Create New Config";

  return (
    <div
      role="alert"
      className="flex flex-col gap-2.5 rounded-[6px] border border-line-strong bg-canvas px-3 py-3"
    >
      <div className="flex flex-col gap-1">
        <p className="m-0 text-[13px] leading-4 font-semibold text-ink">
          {title}
        </p>
        <p className="m-0 text-[12px] leading-4 break-words text-destructive">
          {configError}
        </p>
        {configPath && (
          <p className="m-0 font-mono text-[12px] leading-4 break-all text-ink-3">
            File: {configPath}
          </p>
        )}
        <p className="m-0 pt-0.5 text-[12px] leading-4 text-ink-2">
          {guidance}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={isResetting} onClick={onReset}>
          {actionLabel}
        </Button>
        <Button
          variant="secondary"
          disabled={isRetrying || isResetting}
          onClick={onRetry}
        >
          {isRetrying ? "Retrying..." : "Retry"}
        </Button>
      </div>
    </div>
  );
}
