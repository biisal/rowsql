import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPrettyIfJson, isJsonObjectOrArray } from "@/lib/format";
import { cn } from "@/lib/utils";

interface InspectorFieldProps {
  label: string;
  value: unknown;
  dataType?: string;
  copyable?: boolean;
}

export function InspectorField({
  label,
  value,
  dataType,
  copyable = true,
}: InspectorFieldProps) {
  const isNull = value === null || value === undefined;
  const isJson = isJsonObjectOrArray(value);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatPrettyIfJson(value));
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="group flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[12px] leading-4 font-medium text-ink-2">
          {label}
        </span>
        {(copyable && !isNull) || dataType ? (
          <div className="flex shrink-0 items-center gap-1">
            {copyable && !isNull && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => void handleCopy()}
                aria-label={`Copy ${label}`}
                title="Copy value"
                className="opacity-70 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Copy className="h-3 w-3" strokeWidth={1.5} />
              </Button>
            )}
            {dataType && (
              <span className="font-mono text-[11px] leading-4 text-ink-3">
                {dataType}
              </span>
            )}
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "min-h-7 rounded-[6px] bg-field px-2.5 py-1.5 text-[13px] leading-4 break-words",
          isNull && "font-mono text-[12px] text-ink-3",
          isJson &&
            "min-h-[80px] overflow-x-auto p-2 font-mono text-[12px] whitespace-pre text-ink",
          !isNull && !isJson && "flex items-center text-ink tabular-nums",
        )}
      >
        {isNull ? "NULL" : formatPrettyIfJson(value)}
      </div>
    </div>
  );
}
