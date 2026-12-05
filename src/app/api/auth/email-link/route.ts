import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/safe-return-path";

export const runtime = "nodejs";

const genericMessage = "If the email belongs to a WAGMI account, a sign-in code and link will arrive shortly.";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; next?: string };
    const email = body.email?.trim().toLowerCase() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const redirectTo = new URL("/auth/callback", request.url);
    redirectTo.searchParams.set("next", safeReturnPath(body.next));
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: redirectTo.toString(),
      },
    });

    if (error?.code === "user_not_found") {
      return NextResponse.json({ message: genericMessage });
    }
    if (error) {
      console.error("Email sign-in request failed.", error);
      return NextResponse.json({ error: "Could not send a sign-in email. Please try again later." }, { status: 503 });
    }

    return NextResponse.json({ message: genericMessage });
  } catch (error) {
    console.error("Email sign-in request failed unexpectedly.", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
