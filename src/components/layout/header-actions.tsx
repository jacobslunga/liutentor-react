import { useParams } from "@tanstack/react-router";
import { ChatCircleIcon, UploadSimpleIcon } from "@/components/icons";
import { AuthActions } from "@/components/auth/auth-actions";
import { RouterLinkButton } from "@/components/shared/router-link";
import { cn } from "@/lib/utils";
import { useUploadModal } from "@/stores/upload-modal";
import { Button } from "@/components/ui/button";

export function HeaderActions({ className }: { className?: string }) {
  const openUploadModal = useUploadModal((s) => s.open);

  const { courseCode } = useParams({ strict: false });

  return (
    <div className={cn("flex shrink-0 items-center gap-2", className)}>
      <div className="sm:hidden">
        <RouterLinkButton
          to="/chatt"
          size="icon-sm"
          variant="ghost"
          aria-label="Chatt"
        >
          <ChatCircleIcon />
        </RouterLinkButton>
      </div>
      <div className="hidden items-center gap-2 sm:flex">
        <RouterLinkButton to="/chatt" variant="ghost" size="sm">
          <ChatCircleIcon />
          Chatt
        </RouterLinkButton>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openUploadModal(courseCode)}
        >
          <UploadSimpleIcon />
          Ladda upp
        </Button>
      </div>
      <AuthActions showSettings />
    </div>
  );
}
