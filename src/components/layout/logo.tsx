import { cn } from "@/lib/utils";
import { LogoIcon } from "./logo-icon";

interface LogoProps {
  festive?: boolean;
  showIcon?: boolean;
  className?: string;
  iconClassName?: string;
  textClassName?: string;
}

export function Logo({
  festive = true,
  showIcon = true,
  className,
  iconClassName,
  textClassName,
}: LogoProps) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      {showIcon && (
        <LogoIcon festive={festive} className={cn("size-7", iconClassName)} />
      )}
      <span
        className={cn(
          "font-logo text-lg font-bold",
          festive &&
            "bg-linear-to-b from-red-500 via-red-600 to-red-800 bg-clip-text text-transparent dark:from-white dark:via-sky-100 dark:to-sky-300",
          textClassName,
        )}
      >
        LiU Tentor
      </span>
    </span>
  );
}
