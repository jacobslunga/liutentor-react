import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/stores/auth";

export function useLearnMemory() {
  const userId = useUser()?.id;
  return useQuery({
    queryKey: ["learn-memory", userId, "enabled"],
    enabled: !!userId,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("learn_memory_settings")
        .select("enabled")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data?.enabled === true;
    },
  });
}
