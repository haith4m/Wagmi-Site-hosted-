import type { User } from "@/types";
import { getSupabaseUser } from "@/lib/supabase/user";

/** Resolve the signed-in user inside a route handler from the session cookie. */
export async function getRequestUser(): Promise<User | null> {
  return getSupabaseUser();
}
