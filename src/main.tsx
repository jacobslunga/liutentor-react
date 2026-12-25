import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { IconContext, type IconProps } from "@/components/icons";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { initAnalytics, trackPageView } from "@/lib/analytics";
import { queryClient } from "@/lib/query-client";
import { router } from "@/router";
import { initAuth } from "@/stores/auth";
import { initInputModality } from "@/lib/input-modality";

const iconDefaults: IconProps = { size: 24, "aria-hidden": true };

void initAuth();
initInputModality();

initAnalytics();

router.subscribe("onResolved", ({ toLocation }) =>
  requestAnimationFrame(() => trackPageView(toLocation.pathname)),
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <IconContext.Provider value={iconDefaults}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    </IconContext.Provider>
  </StrictMode>,
);
