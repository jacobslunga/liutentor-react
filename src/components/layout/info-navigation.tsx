import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon, XIcon } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { siteLinks } from "./site-links";

export function InfoNavigation() {
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const reducedMotion = useReducedMotion();

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setPresent(true);
    setOpen(nextOpen);
  }

  return (
    <Dialog open={present} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Öppna meny"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            aria-hidden="true"
            className="size-6"
          >
            <path d="M4 8h16" />
            <path d="M4 16h16" />
          </svg>
        </Button>
      </DialogTrigger>
      {present && (
        <DialogPortal forceMount>
          <DialogOverlay
            asChild
            className="bg-black/15 backdrop-blur-md dark:bg-black/35"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: open ? 1 : 0 }}
              transition={{
                duration: reducedMotion ? 0 : open ? 0.16 : 0.12,
                ease: "easeOut",
              }}
            />
          </DialogOverlay>
          <DialogPrimitive.Content asChild aria-describedby={undefined}>
            <motion.div
              initial={{ opacity: 0, x: reducedMotion ? 0 : 20 }}
              animate={{
                opacity: open ? 1 : 0,
                x: open || reducedMotion ? 0 : 20,
              }}
              transition={{
                duration: reducedMotion ? 0 : open ? 0.16 : 0.12,
                ease: "easeOut",
              }}
              onAnimationComplete={() => {
                if (!open) setPresent(false);
              }}
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] shadow-xl outline-none sm:inset-y-3 sm:right-3 sm:max-w-sm sm:rounded-3xl sm:border"
            >
              <div className="flex items-center justify-between py-4 pr-4 pl-7">
                <DialogTitle className="text-lg font-semibold">
                  Meny
                </DialogTitle>
                <DialogClose asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10 bg-muted"
                    aria-label="Stäng meny"
                  >
                    <XIcon className="size-5" />
                  </Button>
                </DialogClose>
              </div>
              <nav
                aria-label="Huvudmeny"
                className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 pt-2 pb-6"
              >
                {siteLinks.map((section) => (
                  <div key={section.title}>
                    <p className="mb-2 px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {section.title}
                    </p>
                    <ul>
                      {section.links.map((link) => (
                        <li key={link.to}>
                          <DialogClose asChild>
                            <Link
                              to={link.to}
                              activeOptions={{ exact: true }}
                              activeProps={{
                                className:
                                  "bg-selected text-primary hover:bg-selected-hover",
                                "aria-current": "page",
                              }}
                              className="group flex min-h-12 items-center justify-between gap-4 rounded-lg px-3 py-2 text-lg font-medium transition-colors hover:bg-hover keyboard-focus:outline-2 keyboard-focus:outline-offset-4 keyboard-focus:outline-ring"
                            >
                              {link.name}
                              <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                            </Link>
                          </DialogClose>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
            </motion.div>
          </DialogPrimitive.Content>
        </DialogPortal>
      )}
    </Dialog>
  );
}
