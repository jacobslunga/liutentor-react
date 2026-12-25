import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { ArrowLeftIcon } from "@/components/icons";
import { useEffect } from "react";
import { Logo } from "@/components/layout/logo";
import { useSeo } from "@/hooks/use-seo";
import { getUser, useUser } from "@/stores/auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_profile")({
  beforeLoad: async ({ location }) => {
    if (!(await getUser()))
      throw redirect({
        to: "/logga-in",
        search: { redirect: location.href },
        replace: true,
      });
  },
  component: ProfileLayout,
});

function ProfileLayout() {
  useSeo({
    title: "Min profil",
    description: "Hantera din profil på LiU Tentor.",
    path: "/me",
    robots: "noindex, nofollow",
  });
  const router = useRouter();
  const navigate = useNavigate();
  const user = useUser();

  useEffect(() => {
    if (!user)
      void navigate({
        to: "/logga-in",
        search: { redirect: router.state.location.href },
        replace: true,
      });
  }, [user, navigate, router, router.state.location.href]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 w-full">
        <div className="absolute inset-0 -z-10 bg-background/80 mask-[linear-gradient(to_bottom,black,transparent)] backdrop-blur-sm" />
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.history.back()}
          >
            <ArrowLeftIcon />
            Tillbaka
          </Button>
          <Link
            to="/"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
          >
            <Logo />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}
