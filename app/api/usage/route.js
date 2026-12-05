import { requireUserId } from "@/lib/auth";
import { toErrorResponse } from "@/lib/http";
import { dailyUsage } from "@/lib/limits/usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await dailyUsage(await requireUserId()), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return toErrorResponse(error, "Could not load usage.");
  }
}
