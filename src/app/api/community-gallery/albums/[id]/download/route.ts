import { ZipArchive, type Archiver, type EntryData } from "archiver";
import { PassThrough, Readable } from "node:stream";
import { galleryErrorResponse } from "@/lib/community-gallery-api";
import { communityGalleryService } from "@/lib/services/community-gallery";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

function filename(value: string): string {
  const safe = value.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
  return safe || "wagmi-gallery";
}

function appendEntry(archive: Archiver, source: Readable, name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onEntry = (entry: EntryData) => {
      if (entry.name !== name) return;
      archive.off("entry", onEntry);
      archive.off("error", onError);
      resolve();
    };
    const onError = (error: Error) => {
      archive.off("entry", onEntry);
      archive.off("error", onError);
      reject(error);
    };
    archive.on("entry", onEntry);
    archive.on("error", onError);
    archive.append(source, { name });
  });
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const { title, photos } = await communityGalleryService.getAlbumZipEntries(id);
    const archive = new ZipArchive({ zlib: { level: 0 } });
    const output = new PassThrough();
    archive.on("error", (error: Error) => output.destroy(error));
    archive.pipe(output);

    void (async () => {
      try {
        for (const [index, photo] of photos.entries()) {
          const asset = await communityGalleryService.getPhotoAsset(photo.id, "original");
          const name = `${String(index + 1).padStart(3, "0")}-${photo.filename}`;
          const bytes = Buffer.from(await asset.blob.arrayBuffer());
          await appendEntry(archive, Readable.from([bytes]), name);
        }
        await archive.finalize();
      } catch (error) {
        output.destroy(error instanceof Error ? error : new Error("Album archive could not be created."));
      }
    })();

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        output.pause();
        output.on("data", (chunk: Buffer) => {
          controller.enqueue(new Uint8Array(chunk));
          output.pause();
        });
        output.on("end", () => controller.close());
        output.on("error", (error: Error) => controller.error(error));
      },
      pull() {
        output.resume();
      },
      cancel() {
        output.destroy();
      },
    });
    return new Response(body, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename(title)}.zip"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return galleryErrorResponse(error);
  }
}
