import { authGuard } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authGuard(request);
  if (denied) return denied;
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const { rows: [image] } = await (await db()).query<{ content: Buffer }>(
    "SELECT content FROM quote_images WHERE id=$1", [id.data],
  );
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.content), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
