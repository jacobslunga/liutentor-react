import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ElementType } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { segmentedItemClass, segmentedListClass } from "@/components/ui/tabs";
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
      className={cn("relative isolate", segmentedListClass, className)}
    >
      {options.map(({ value: optionValue, label, icon: Icon, iconOnly }) => {
        const item = (
          <ToggleGroupPrimitive.Item
            key={optionValue}
            value={optionValue}
            aria-label={iconOnly ? label : undefined}
            className={segmentedItemClass}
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
