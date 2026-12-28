import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-7 w-full min-w-0 rounded-[6px] border-0 bg-field px-2.5 text-[13px] leading-4 text-ink caret-ink transition-colors outline-none placeholder:text-ink-3 hover:bg-field-focus focus:bg-field-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-field",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
