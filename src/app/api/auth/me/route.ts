import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getRequestUser();
  return NextResponse.json({ user });
}
