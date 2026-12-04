import { NextResponse } from "next/server";
import { getSupabaseUser } from "@/lib/supabase/user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const message =
        error.code === "email_not_confirmed"
          ? "Confirm your email before signing in, or use an email sign-in link."
          : "Invalid email or password.";
      return NextResponse.json({ error: message }, { status: 401 });
    }

    return NextResponse.json({ user: await getSupabaseUser() });
  } catch {
    console.error("Password sign-in failed unexpectedly.");
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
