import { NextResponse } from "next/server";
import { requireEditorialAdmin } from "@/lib/editorial-api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const access = await requireEditorialAdmin();
  if (access.response) return access.response;

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 422 });
  }
  const extension = EXTENSIONS[file.type];
  if (!extension) {
    return NextResponse.json({ error: "Upload a JPEG, PNG, WebP, or AVIF image." }, { status: 415 });
  }
  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Images must be smaller than 12 MB." }, { status: 413 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const key = `${access.user.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage
      .from("editorial-media")
      .upload(key, file, { contentType: file.type, upsert: false });
    if (error) {
      return NextResponse.json({ error: `Image upload failed: ${error.message}` }, { status: 503 });
    }
    const { data } = supabase.storage.from("editorial-media").getPublicUrl(key);
    return NextResponse.json({ url: data.publicUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The image could not be uploaded.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
