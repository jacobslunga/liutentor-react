import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ElementType } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  SegmentedPill,
  segmentedItemClass,
  segmentedListClass,
} from "@/components/ui/tabs";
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
  size = "default",
  className,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentedOption<T>[];
  "aria-label": string;
  size?: "sm" | "default";
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={ariaLabel}
      value={value}
      onValueChange={(next) => next && onValueChange(next as T)}
      className={cn(segmentedListClass, size === "sm" && "h-7", className)}
    >
      <SegmentedPill />
      {options.map(({ value: optionValue, label, icon: Icon, iconOnly }) => {
        const item = (
          <ToggleGroupPrimitive.Item
            key={optionValue}
            value={optionValue}
            aria-label={iconOnly ? label : undefined}
            className={cn(segmentedItemClass, size === "sm" && "px-2.5")}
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
