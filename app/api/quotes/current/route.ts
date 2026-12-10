import { authGuard } from "@/lib/auth";
import { activeQuote } from "@/lib/quotes";

export async function GET(request: Request) {
  const denied = await authGuard(request);
  if (denied) return denied;
  return Response.json(await activeQuote(), { headers: { "Cache-Control": "private, no-store" } });
}
