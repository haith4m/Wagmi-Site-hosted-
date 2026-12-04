import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { editorialDatabaseConfigured } from "@/lib/services/editorial";
import type { User } from "@/types";

const EDITORIAL_ROLES = new Set(["super_admin", "event_manager", "content_moderator"]);

export async function requireEditorialAdmin(): Promise<
  { user: User; response: null } | { user: null; response: NextResponse }
> {
  if (!editorialDatabaseConfigured()) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Editorial management requires Supabase configuration and the editorial schema." },
        { status: 503 },
      ),
    };
  }

  const user = await getRequestUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Sign in to manage editorial content." }, { status: 401 }) };
  }
  if (!EDITORIAL_ROLES.has(user.role)) {
    return { user: null, response: NextResponse.json({ error: "You do not have permission to manage editorial content." }, { status: 403 }) };
  }
  return { user, response: null };
}

export function editorialErrorResponse(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }
  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
  const message = error instanceof Error ? error.message : "";

  if (code === "23505") return NextResponse.json({ error: "That URL is already in use. Choose a different slug." }, { status: 409 });
  if (message.includes("not found")) return NextResponse.json({ error: message }, { status: 404 });
  if (message.includes("Supabase configuration")) return NextResponse.json({ error: message }, { status: 503 });
  return NextResponse.json({ error: "Editorial content could not be saved. Check the content and try again." }, { status: 500 });
}
