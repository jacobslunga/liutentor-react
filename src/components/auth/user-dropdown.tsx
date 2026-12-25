import { useNavigate } from "@tanstack/react-router";
import {
  ArrowsClockwiseIcon,
  ChatIcon,
  GearIcon,
  InfoIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  QuestionIcon,
  SignOutIcon,
  SunIcon,
  UserIcon,
} from "@/components/icons";
import { useTheme } from "next-themes";
import { useState } from "react";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { signOut } from "@/lib/auth";
import { useProfile } from "@/queries/profile";
import { UserAvatar } from "./user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEMES = [
  { value: "light", label: "Ljust", Icon: SunIcon },
  { value: "dark", label: "Mörkt", Icon: MoonIcon },
  { value: "system", label: "System", Icon: MonitorIcon },
] as const;

export function UserDropdown({ sidebar = false }: { sidebar?: boolean } = {}) {
  const navigate = useNavigate();
  const { user, displayName, isError, isFetching, retry } = useProfile();
  const { theme = "system", setTheme } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const themeLabel = THEMES.find((t) => t.value === theme)?.label ?? "System";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={
              sidebar
                ? "flex h-12 w-full items-center gap-3 rounded-md px-2.5 text-sm hover:bg-hover aria-expanded:bg-hover"
                : "rounded-full transition-opacity hover:opacity-80"
            }
            aria-label="Kontomeny"
          >
            <UserAvatar className={sidebar ? "size-6" : "size-10"} />
            {sidebar && (
              <span className="truncate">{displayName || user?.email}</span>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={sidebar ? "start" : "end"}
          className="w-56 [&_[role=menuitem]]:text-sm"
        >
          <div className="flex items-center gap-2 px-2 py-2">
            <UserAvatar className="size-8 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {displayName || user?.email}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {displayName ? user?.email : "Inloggad"}
              </p>
            </div>
          </div>
          <DropdownMenuSeparator />
          {isError && (
            <DropdownMenuItem
              disabled={isFetching}
              onSelect={() => void retry()}
            >
              <ArrowsClockwiseIcon />
              Försök ladda profilen igen
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void navigate({ to: "/me" })}>
            <UserIcon />
            Profil
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
            <GearIcon />
            Inställningar
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <PaletteIcon />
              Utseende
              <span className="ml-auto text-xs text-muted-foreground">
                {themeLabel}
              </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-40">
              <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
                {THEMES.map(({ value, label, Icon }) => (
                  <DropdownMenuRadioItem
                    key={value}
                    value={value}
                    className="text-sm"
                  >
                    <Icon />
                    {label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void navigate({ to: "/faq" })}>
            <QuestionIcon />
            Vanliga frågor
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void navigate({ to: "/feedback" })}>
            <ChatIcon />
            Skicka feedback
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void navigate({ to: "/om-oss" })}>
            <InfoIcon />
            Om LiU Tentor
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void signOut()}>
            <SignOutIcon />
            Logga ut
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
