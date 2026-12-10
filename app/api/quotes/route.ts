import { authGuard } from "@/lib/auth";
import { db } from "@/lib/db";
import type { QuoteImage } from "@/lib/quotes";
import sharp from "sharp";
import { z } from "zod";

const maxUpload = 2 * 1024 * 1024;

export async function GET(request: Request) {
  const denied = await authGuard(request);
  if (denied) return denied;
  const { rows } = await (await db()).query<QuoteImage>("SELECT id,name FROM quote_images ORDER BY position");
  return Response.json(rows, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const denied = await authGuard(request);
  if (denied) return denied;
  if (Number(request.headers.get("content-length")) > maxUpload + 4096) {
    return Response.json({ error: "The cropped image is too large." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const image = form?.get("image");
  const name = z.string().trim().min(1).max(200).safeParse(form?.get("name"));
  if (!(image instanceof File) || !image.size || image.size > maxUpload || !name.success) {
    return Response.json({ error: "Choose a square quote image under 2 MB and enter a name." }, { status: 400 });
  }
  let content: Buffer;
  try {
    const input = sharp(Buffer.from(await image.arrayBuffer()), { limitInputPixels: 1_048_576 });
    const { format, width, height } = await input.metadata();
    if (format !== "jpeg" || !width || width !== height) {
      return Response.json({ error: "Crop the image to a square before saving." }, { status: 400 });
    }
    content = await input.resize(768, 768, { withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  } catch {
    return Response.json({ error: "Could not read the cropped image." }, { status: 400 });
  }
  const { rows: [quote] } = await (await db()).query<QuoteImage>(
    "INSERT INTO quote_images(name,content) VALUES($1,$2) RETURNING id,name",
    [name.data, content],
  );
  return Response.json(quote, { status: 201 });
}

export async function DELETE(request: Request) {
  const denied = await authGuard(request);
  if (denied) return denied;
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return Response.json({ error: "Invalid quote image." }, { status: 400 });
  const result = await (await db()).query("DELETE FROM quote_images WHERE id=$1", [id.data]);
  return result.rowCount
    ? Response.json({ ok: true })
    : Response.json({ error: "Quote image not found." }, { status: 404 });
}
