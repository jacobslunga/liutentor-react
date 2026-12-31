import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DialogPresence } from "@/components/shared/dialog-presence";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/lib/supabase";
import { useLearnMemory } from "@/queries/learn-memory";
import { useUser } from "@/stores/auth";

export function MemorySettings() {
  const user = useUser();
  return user ? <MemoryControls key={user.id} userId={user.id} /> : null;
}

function MemoryControls({ userId }: { userId: string }) {
  const client = useQueryClient();
  const enabled = useLearnMemory();
  const [confirm, setConfirm] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const memories = useQuery({
    queryKey: ["learn-memory", userId, "notes"],
    enabled: expanded,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("learn_memories")
        .select("id,kind,summary,created_at,study_courses(name)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data.map((row) => ({
        ...row,
        course: (Array.isArray(row.study_courses)
          ? row.study_courses[0]
          : row.study_courses
        )?.name,
      }));
    },
  });
  const change = useMutation({
    mutationFn: async (action: boolean | string | null) => {
      const { error } =
        typeof action === "boolean"
          ? await supabase.from("learn_memory_settings").upsert({
              user_id: userId,
              enabled: action,
              revision: crypto.randomUUID(),
            })
          : await supabase.rpc("forget_learn_memory", { memory_id: action });
      if (error) throw error;
    },
    onSuccess: async () => {
      setConfirm(false);
      await client.invalidateQueries({ queryKey: ["learn-memory", userId] });
    },
    onError: () => toast.error("Det gick inte att ändra minnet."),
  });
  return (
    <section className="my-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Minne i chatten</h3>
        <Switch
          aria-label="Minne i chatten"
          checked={enabled.data ?? false}
          disabled={enabled.data === undefined || change.isPending}
          onCheckedChange={(value) => change.mutate(value)}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {enabled.isError
          ? "Minnet är inte tillgängligt just nu."
          : "Spara det senaste igenkända studieämnet per chatt i 14 dagar eller i 60 dagar inom samma kurs. Uttalade önskemål om hur du vill få förklaringar gäller i alla kurser tills du raderar dem. Om du stänger av minnet finns sparade minnen kvar."}
      </p>
      {!enabled.isError && (
        <Button
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Dölj minnen" : "Hantera minnen"}
        </Button>
      )}
      {expanded && (
        <div className="space-y-2 text-sm">
          {memories.isError ? (
            "Kunde inte hämta minnen."
          ) : memories.isPending ? (
            "Hämtar minnen…"
          ) : !memories.data.length ? (
            "Inga sparade minnen."
          ) : (
            <>
              {memories.data.map((note) => (
                <div
                  key={note.id}
                  className="flex items-center justify-between gap-2 border-b py-2"
                >
                  <div className="min-w-0">
                    {note.summary}
                    <p className="truncate text-xs text-muted-foreground">
                      {note.course ??
                        (note.kind === "preference"
                          ? "Svarsstil"
                          : "Chatt")}{" "}
                      · {new Date(note.created_at).toLocaleDateString("sv-SE")}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={"Radera " + note.summary}
                    disabled={change.isPending}
                    onClick={() => change.mutate(note.id)}
                  >
                    Radera
                  </Button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                disabled={change.isPending}
                onClick={() => setConfirm(true)}
              >
                Rensa alla minnen
              </Button>
            </>
          )}
        </div>
      )}
      <DialogPresence>
        {confirm && (
          <ConfirmDialog
            title="Rensa alla minnen?"
            confirmLabel="Rensa"
            isPending={change.isPending}
            onCancel={() => setConfirm(false)}
            onConfirm={() => change.mutate(null)}
          >
            Alla sparade minnen försvinner permanent. Din chatthistorik finns
            kvar.
          </ConfirmDialog>
        )}
      </DialogPresence>
    </section>
  );
}
