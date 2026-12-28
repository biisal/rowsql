import { Fragment } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex h-7 items-center rounded-[6px] p-[2px]",
        "bg-seg-track ring-1 ring-inset ring-line-subtle",
        className,
      )}
    >
      {options.map((option, index) => {
        const isActive = option.value === value;
        const nextOption = options[index + 1];
        const showDivider =
          nextOption && !isActive && nextOption.value !== value;

        return (
          <Fragment key={option.value}>
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(option.value)}
              className={cn(
                "h-6 rounded-[4px] border-0 px-3 text-[12.5px] leading-4 whitespace-nowrap transition-colors",
                isActive
                  ? "bg-seg-thumb font-semibold text-ink shadow-seg"
                  : "bg-transparent font-medium text-ink-2 hover:text-ink",
              )}
            >
              {option.label}
            </button>
            {showDivider && (
              <span
                aria-hidden="true"
                className="h-3.5 w-px shrink-0 bg-line-strong"
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
