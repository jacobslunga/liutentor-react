import { DialogPresence } from "@/components/shared/dialog-presence";
import { useQueryClient } from "@tanstack/react-query";
import {
  Link,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import {
  CaretRightIcon,
  DotsThreeIcon,
  FolderFilledIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import {
  createStudyCourse,
  deleteStudyCourse,
  renameStudyCourse,
  type StudyCourse,
} from "@/lib/study-courses";
import { cn } from "@/lib/utils";
import { studyCoursesKey, useStudyCourses } from "@/queries/study-courses";
import { useConversationList } from "@/hooks/use-conversation-list";
import { useChatStore, useChatStoreApi } from "@/stores/chat";
import { CourseNameDialog } from "./course-name-dialog";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/shared/icon-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function SidebarCourses({ onNavigate }: { onNavigate: () => void }) {
  const returnTo = useRouterState({ select: (s) => s.location.href });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const chatStore = useChatStoreApi();
  const { courses, user, isPending, isError } = useStudyCourses();
  const routeCourseId = useParams({ strict: false }).courseId ?? null;
  const openChatCourseId = useChatStore((s) =>
    s.currentConversationId ? s.currentCourseId : null,
  );
  const activeId = routeCourseId ?? openChatCourseId;

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<StudyCourse | null>(null);
  const [pendingDelete, setPendingDelete] = useState<StudyCourse | null>(null);
  const [deleting, setDeleting] = useState(false);

  const updateCache = (update: (old: StudyCourse[]) => StudyCourse[]) => {
    if (user)
      queryClient.setQueryData<StudyCourse[]>(studyCoursesKey(user.id), (old) =>
        update(old ?? []),
      );
  };

  async function create(name: string) {
    if (!user) return;
    try {
      const course = await createStudyCourse(user.id, name);
      updateCache((old) => [course, ...old]);
      setCreating(false);
      onNavigate();
      void navigate({
        to: "/chatt/kurs/$courseId",
        params: { courseId: course.id },
      });
    } catch {
      toast.error("Kunde inte skapa kursen.");
      throw new Error("create failed");
    }
  }

  async function rename(name: string) {
    if (!renaming) return;
    try {
      await renameStudyCourse(renaming.id, name);
      updateCache((old) =>
        old.map((c) => (c.id === renaming.id ? { ...c, name } : c)),
      );
      setRenaming(null);
    } catch {
      toast.error("Kunde inte byta namn.");
      throw new Error("rename failed");
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteStudyCourse(pendingDelete.id);
      queryClient.removeQueries({ queryKey: ["course-pdf"], type: "inactive" });
      updateCache((old) => old.filter((c) => c.id !== pendingDelete.id));

      if (chatStore.getState().currentCourseId === pendingDelete.id)
        chatStore.getState().clearChat();

      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (pendingDelete.id === activeId)
        void navigate({ to: "/chatt", replace: true });
      toast.success("Kursen raderades");
      setPendingDelete(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Kunde inte radera kursen.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="mt-5">
      <div className="flex items-center justify-between px-2.5">
        <h3 className="py-2 text-sm font-medium text-subtle">Kurser</h3>
        {user && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Ny kurs"
            title="Ny kurs"
            onClick={() => setCreating(true)}
          >
            <PlusIcon />
          </Button>
        )}
      </div>
      {!user ? (
        <p className="px-3 py-1 text-xs leading-relaxed text-muted-foreground">
          <Link
            to="/logga-in"
            search={{ redirect: returnTo }}
            className="underline underline-offset-2"
          >
            Logga in
          </Link>{" "}
          för att skapa kurser med eget material.
        </p>
      ) : isPending ? null : isError ? (
        <p className="px-3 py-1 text-sm text-destructive">
          Kunde inte hämta kurser.
        </p>
      ) : !courses.length ? (
        <p className="px-3 py-2 text-sm text-muted-foreground">
          Dina kurser hamnar här.
        </p>
      ) : (
        <ul>
          {courses.map((course) => (
            <li key={course.id}>
              <div
                className={cn(
                  "group relative flex items-center rounded-md transition-colors",
                  course.id === activeId
                    ? "bg-selected hover:bg-selected-hover"
                    : "hover:bg-hover",
                )}
              >
                <button
                  type="button"
                  aria-expanded={!!expanded[course.id]}
                  aria-label={`Chattar i ${course.name}`}
                  className="ml-1 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-hover hover:text-foreground"
                  onClick={() =>
                    setExpanded((prev) => ({
                      ...prev,
                      [course.id]: !prev[course.id],
                    }))
                  }
                >
                  <CaretRightIcon
                    className={cn(
                      "size-3.5 transition-transform",
                      expanded[course.id] && "rotate-90",
                    )}
                  />
                </button>
                <Link
                  to="/chatt/kurs/$courseId"
                  params={{ courseId: course.id }}
                  className="flex min-w-0 flex-1 items-center gap-2 py-2 pr-8 pl-1"
                  onClick={onNavigate}
                >
                  <FolderFilledIcon className="size-4 shrink-0 text-brand" />
                  <span className="truncate text-sm font-medium">
                    {course.name}
                  </span>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Alternativ för ${course.name}`}
                      hideTooltip
                      className="absolute right-1 opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 md:opacity-0"
                    >
                      <DotsThreeIcon />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-48">
                    <DropdownMenuItem onSelect={() => setRenaming(course)}>
                      <PencilSimpleIcon />
                      Byt namn
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setPendingDelete(course)}
                    >
                      <TrashIcon />
                      Ta bort
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {expanded[course.id] && (
                <CourseChatList course={course} onNavigate={onNavigate} />
              )}
            </li>
          ))}
        </ul>
      )}

      <CourseNameDialog
        open={creating}
        onOpenChange={setCreating}
        onSubmit={create}
      />
      <CourseNameDialog
        open={!!renaming}
        onOpenChange={(value) => !value && setRenaming(null)}
        initialName={renaming?.name}
        onSubmit={rename}
      />

      <DialogPresence>
        {pendingDelete && (
          <ConfirmDialog
            title="Radera kursen?"
            confirmLabel="Radera"
            isPending={deleting}
            onConfirm={() => void confirmDelete()}
            onCancel={() => setPendingDelete(null)}
          >
            "{pendingDelete.name}" raderas permanent, med allt material och alla
            chattar i kursen. Det går inte att ångra.
          </ConfirmDialog>
        )}
      </DialogPresence>
    </section>
  );
}

function CourseChatList({
  course,
  onNavigate,
}: {
  course: StudyCourse;
  onNavigate: () => void;
}) {
  const { conversations, isPending, isError } = useConversationList("learn", {
    courseId: course.id,
  });

  return (
    <div className="mr-1 ml-10 border-l pl-1">
      {isPending ? (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">
          Hämtar chattar...
        </p>
      ) : isError ? (
        <p className="px-2 py-1.5 text-sm text-destructive">
          Kunde inte hämta chattar.
        </p>
      ) : !conversations.length ? (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">
          Inga chattar i kursen än.
        </p>
      ) : (
        <ul>
          {conversations.map((chat) => (
            <li key={chat.id}>
              <Link
                to="/chatt/$conversationId"
                params={{ conversationId: chat.id }}
                className="block truncate rounded-md px-2 py-1.5 text-sm transition-colors"
                activeProps={{
                  className: "bg-selected hover:bg-selected-hover",
                }}
                inactiveProps={{
                  className:
                    "text-muted-foreground hover:bg-hover hover:text-foreground",
                }}
                title={chat.title}
                onClick={onNavigate}
              >
                {chat.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
