import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/safe-return-path";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { displayName?: string; email?: string; password?: string; next?: string };
    const displayName = body.displayName?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    if (displayName.length < 3 || !email || password.length < 8) {
      return NextResponse.json({ error: "Enter your name, email, and a password of at least 8 characters." }, { status: 400 });
    }

    const emailRedirectTo = new URL("/auth/callback", request.url);
    emailRedirectTo.searchParams.set("next", safeReturnPath(body.next));
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: emailRedirectTo.toString(),
      },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ user: data.user, needsEmailConfirmation: !data.session }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
