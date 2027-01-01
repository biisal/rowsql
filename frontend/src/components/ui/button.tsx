import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] text-[13px] leading-4 tracking-[-0.01em] whitespace-nowrap transition-[background-color,border-color,box-shadow,color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] outline-none disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-transparent bg-primary font-medium text-primary-foreground hover:bg-primary-hover active:scale-[0.985]",
        secondary:
          "border border-btn2-border bg-btn2 font-medium text-ink shadow-btn2 hover:bg-btn2-hover active:scale-[0.985]",
        destructive:
          "border border-transparent bg-danger font-medium text-danger-fg hover:brightness-92 active:scale-[0.985]",
        "destructive-outline":
          "border border-btn2-border bg-btn2 font-medium text-destructive shadow-btn2 hover:bg-btn2-hover active:scale-[0.985]",
        ghost:
          "border-0 bg-transparent font-medium text-ink-2 hover:bg-hover hover:text-ink active:scale-[0.985] disabled:opacity-40 data-[active=true]:bg-sidebar-accent data-[active=true]:text-ink",
        link: "rounded-none border-0 bg-transparent text-[12px] leading-4 font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink",
      },
      size: {
        default: "h-7 px-3",
        md: "h-8 rounded-[8px] px-3",
        icon: "h-7 w-7 p-0",
        "icon-xs": "h-5 w-5 rounded-[5px] p-0",
        "icon-xxs": "h-4 w-4 rounded-[4px] p-0",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0 py-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  type,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      type={asChild ? type : (type ?? "button")}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button };
