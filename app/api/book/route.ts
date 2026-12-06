import { book, bookingInfo } from "@/lib/ops";
import { handle } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug") ?? "actionpackd";
  return handle(() => bookingInfo(slug));
}

export async function POST(request: Request) {
  const body = (await request.json()) as { slug?: string; name: string; company: string; email: string; phone: string; start: string };
  return handle(() => book(body.slug || "actionpackd", body));
}
