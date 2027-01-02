import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-7 w-full min-w-0 rounded-md border-0 bg-foreground/6 px-2.5 text-sm text-foreground caret-foreground transition-colors outline-none placeholder:text-muted-foreground hover:bg-foreground/10 focus:bg-foreground/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-foreground/6",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
