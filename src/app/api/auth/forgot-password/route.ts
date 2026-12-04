import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string };
    const email = body.email?.trim().toLowerCase() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const redirectTo = new URL("/auth/callback", request.url);
    redirectTo.searchParams.set("next", "/reset-password");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo.toString(),
    });
    if (error) {
      console.error("Password reset email request failed.", error);
      return NextResponse.json({ error: "Could not send a reset email. Please try again later." }, { status: 503 });
    }

    return NextResponse.json({
      message: "If an account exists for that email, a password reset link will arrive shortly.",
    });
  } catch (error) {
    console.error("Password reset request failed unexpectedly.", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
