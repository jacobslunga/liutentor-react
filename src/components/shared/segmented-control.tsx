import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ElementType } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;

  label: string;
  icon?: ElementType;

  iconOnly?: boolean;
};

export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  "aria-label": ariaLabel,
  className,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentedOption<T>[];
  "aria-label": string;
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={ariaLabel}
      value={value}
      onValueChange={(next) => next && onValueChange(next as T)}
      className={cn(
        "relative isolate inline-flex h-8 items-center rounded-md bg-accent p-0.5 dark:bg-muted",
        className,
      )}
    >
      {options.map(({ value: optionValue, label, icon: Icon, iconOnly }) => {
        const item = (
          <ToggleGroupPrimitive.Item
            key={optionValue}
            value={optionValue}
            aria-label={iconOnly ? label : undefined}
            className="inline-flex h-full items-center justify-center gap-1.5 rounded-sm px-2.5 text-sm font-medium text-muted-foreground outline-none hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=on]:bg-selected data-[state=on]:text-foreground data-[state=on]:shadow-sm data-[state=on]:ring-1 data-[state=on]:ring-selection-border data-[state=on]:ring-inset [&_svg]:size-4 [&_svg]:shrink-0"
          >
            {Icon && <Icon />}
            {!iconOnly && label}
          </ToggleGroupPrimitive.Item>
        );
        return iconOnly ? (
          <Tooltip key={optionValue}>
            <TooltipTrigger asChild>{item}</TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ) : (
          item
        );
      })}
    </ToggleGroupPrimitive.Root>
  );
}
