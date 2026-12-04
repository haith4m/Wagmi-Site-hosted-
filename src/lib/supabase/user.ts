import type { User } from "@/types";
import { createSupabaseServerClient } from "./server";

export async function getSupabaseUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || !user.email) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username, role, avatar_url, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const displayName = profile?.display_name || user.user_metadata.display_name || user.email.split("@")[0];
  return {
    id: user.id,
    email: user.email,
    username: profile?.username || user.email.split("@")[0],
    displayName,
    role: profile?.role || "member",
    avatarUrl: profile?.avatar_url || null,
    createdAt: profile?.created_at || user.created_at,
  };
}
