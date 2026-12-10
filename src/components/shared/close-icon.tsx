import { createLucideIcon } from "lucide-react";

// A single filled outline avoids seams between crossing SVG strokes in Safari.
export const CloseIcon = createLucideIcon("close", [
  [
    "path",
    {
      d: "M5.293 5.293a1 1 0 0 1 1.414 0L12 10.586l5.293-5.293a1 1 0 0 1 1.414 1.414L13.414 12l5.293 5.293a1 1 0 0 1-1.414 1.414L12 13.414l-5.293 5.293a1 1 0 0 1-1.414-1.414L10.586 12 5.293 6.707a1 1 0 0 1 0-1.414Z",
      fill: "currentColor",
      stroke: "none",
      key: "close-outline",
    },
  ],
]);
