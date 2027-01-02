import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-[80px] w-full min-w-0 resize-y rounded-lg border-0 bg-foreground/6 p-2.5 text-sm leading-5 text-foreground caret-foreground transition-colors outline-none placeholder:text-muted-foreground hover:bg-foreground/10 focus:bg-foreground/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-foreground/6",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
