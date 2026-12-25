import { cn } from "@/lib/utils";
import { CircleNotchIcon } from "@/components/icons";

function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof CircleNotchIcon>) {
  return (
    <CircleNotchIcon
      data-slot="spinner"
      aria-hidden={false}
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
