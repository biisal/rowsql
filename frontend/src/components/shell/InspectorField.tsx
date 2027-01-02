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
        <span className="truncate text-xs font-medium text-muted-foreground">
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
              <span className="font-mono text-2xs text-muted-foreground">
                {dataType}
              </span>
            )}
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "min-h-7 rounded-md bg-foreground/6 px-2.5 py-1.5 break-words",
          isNull && "font-mono text-xs text-muted-foreground",
          isJson &&
            "min-h-[80px] overflow-x-auto p-2 font-mono text-xs whitespace-pre",
          !isNull && !isJson && "flex items-center tabular-nums",
        )}
      >
        {isNull ? "NULL" : formatPrettyIfJson(value)}
      </div>
    </div>
  );
}
