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
  festive = false,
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
      <span className={cn("font-logo text-lg font-bold", textClassName)}>
        LiU Tentor
      </span>
    </span>
  );
}
