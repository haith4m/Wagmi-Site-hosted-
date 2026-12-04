import type { User } from "@/types";
import { getSupabaseUser } from "@/lib/supabase/user";

/**
 * Server-side session resolver.
 *
 * Resolves the verified Supabase session from its HTTP-only auth cookies.
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    return await getSupabaseUser();
  } catch {
    // Outside a request scope (e.g. build-time static render) there is no
    // cookie store — treat as signed out.
    return null;
  }
}
