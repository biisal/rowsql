import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-[80px] w-full min-w-0 resize-y rounded-[8px] border-0 bg-field p-2.5 text-[13px] leading-5 text-ink caret-ink transition-colors outline-none placeholder:text-ink-3 hover:bg-field-focus focus:bg-field-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-field",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
