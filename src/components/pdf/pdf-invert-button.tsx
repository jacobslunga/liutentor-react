import { DropletIcon } from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import { useSettingsStore } from "@/stores/settings";

export function PdfInvertButton() {
  const inverted = useSettingsStore((s) => s.invertPdf);
  const setInverted = useSettingsStore((s) => s.setInvertPdf);

  return (
    <IconButton
      size="icon"
      aria-label="Invertera PDF-färger"
      aria-pressed={inverted}
      className="hidden aria-pressed:bg-selected aria-pressed:text-primary aria-pressed:hover:bg-selected-hover dark:inline-flex"
      onClick={() => setInverted(!inverted)}
    >
      <DropletIcon />
    </IconButton>
  );
}
