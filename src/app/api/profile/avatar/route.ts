import sharp from "sharp";
import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { services } from "@/lib/services";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "avif"]);

export async function POST(request: Request) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Sign in to upload a profile picture." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("avatar");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Choose an image smaller than 5 MB." }, { status: 422 });
  }

  let optimized: Buffer;
  try {
    const source = Buffer.from(await file.arrayBuffer());
    const image = sharp(source, { limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
      return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or AVIF image." }, { status: 415 });
    }
    optimized = await image
      .rotate()
      .resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    console.error("Profile image processing failed", error);
    return NextResponse.json({ error: "That image could not be processed." }, { status: 422 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: currentProfile, error: profileReadError } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();
  if (profileReadError) {
    console.error("Could not read the current profile image", profileReadError);
    return NextResponse.json({ error: "Could not update your profile picture." }, { status: 500 });
  }

  const path = `${user.id}/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await supabase.storage
    .from("member-avatars")
    .upload(path, optimized, { contentType: "image/webp", cacheControl: "3600", upsert: false });
  if (uploadError) {
    console.error("Profile image upload failed", uploadError);
    return NextResponse.json({ error: "Could not upload your profile picture." }, { status: 500 });
  }

  try {
    const profile = await services.profiles.update(user.id, { avatarUrl: path });
    const oldPath = currentProfile?.avatar_url;
    if (oldPath && !/^https?:\/\//i.test(oldPath)) {
      const { error: removeError } = await supabase.storage
        .from("member-avatars")
        .remove([oldPath]);
      if (removeError) console.error("Old profile image cleanup failed", removeError);
    }
    return NextResponse.json({ profile });
  } catch (error) {
    const { error: cleanupError } = await supabase.storage.from("member-avatars").remove([path]);
    if (cleanupError) console.error("Failed to clean up an unused profile image", cleanupError);
    console.error("Could not save uploaded profile image", error);
    return NextResponse.json({ error: "Could not save your profile picture." }, { status: 500 });
  }
}
