import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Tabs as TabsPrimitive } from "radix-ui";

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className,
      )}
      {...props}
    />
  );
}

export const segmentedListClass =
  "relative isolate inline-flex h-8 items-center rounded-full bg-tab-list";
export const segmentedItemClass =
  "relative inline-flex h-full items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 transition-colors [&_svg]:size-4 [&_svg]:shrink-0";

/** Slides behind the active item. Render it inside a `segmentedListClass` list. */
export function SegmentedPill() {
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useLayoutEffect(() => {
    const pill = ref.current;
    const list = pill?.parentElement;
    if (!pill || !list) return;

    const place = (animate: boolean) => {
      const active = list.querySelector<HTMLElement>(
        '[aria-selected="true"], [aria-checked="true"]',
      );
      pill.style.transitionDuration = animate ? "" : "0s";
      pill.style.opacity = active ? "1" : "0";
      if (!active) return;
      pill.style.translate = `${active.offsetLeft}px ${active.offsetTop}px`;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.height = `${active.offsetHeight}px`;
    };
    place(false);

    // Only selection changes slide; layout changes reposition instantly.
    const selection = new MutationObserver(() => place(true));
    selection.observe(list, {
      subtree: true,
      attributeFilter: ["aria-selected", "aria-checked"],
    });
    let width = list.offsetWidth;
    const resize = new ResizeObserver(() => {
      if (list.offsetWidth === width) return;
      width = list.offsetWidth;
      place(false);
    });
    resize.observe(list);
    return () => {
      selection.disconnect();
      resize.disconnect();
    };
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 -z-10 rounded-full bg-tab-active inset-ring inset-ring-tab-border transition-[translate,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
    />
  );
}

const tabsListVariants = cva(
  "group/tabs-list w-fit justify-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
  {
    variants: {
      variant: {
        default: segmentedListClass,
        line: "inline-flex h-8 items-center gap-1 bg-transparent p-0.5",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    >
      {variant !== "line" && <SegmentedPill />}
      {children}
    </TabsPrimitive.List>
  );
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        segmentedItemClass,
        "flex-1 whitespace-nowrap group-data-[variant=line]/tabs-list:rounded-none group-data-[variant=line]/tabs-list:px-1.5 group-data-[variant=line]/tabs-list:text-base group-data-[variant=line]/tabs-list:text-muted-foreground group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start group-data-[variant=line]/tabs-list:hover:text-foreground disabled:pointer-events-none disabled:opacity-50 group-data-[variant=line]/tabs-list:data-active:text-foreground",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
