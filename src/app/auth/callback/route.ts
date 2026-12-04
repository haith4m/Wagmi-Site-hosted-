import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function getSafeRedirect(requestUrl: URL, next: string | null): URL {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return new URL("/dashboard", requestUrl);
  }

  const target = new URL(next, requestUrl);
  return target.origin === requestUrl.origin ? target : new URL("/dashboard", requestUrl);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const redirectTo = getSafeRedirect(requestUrl, requestUrl.searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(new URL("/login?auth=link-error", requestUrl));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Auth callback code exchange failed.", error);
    return NextResponse.redirect(new URL("/login?auth=link-error", requestUrl));
  }

  return NextResponse.redirect(redirectTo);
}
