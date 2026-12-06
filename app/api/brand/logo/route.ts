import { logoData } from "@/lib/ops";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const tenant = new URL(request.url).searchParams.get("tenant") ?? "actionpackd";
  const data = await logoData(tenant);
  if (!data) return new Response(null, { status: 404 });
  const match = data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return new Response(null, { status: 404 });
  const bytes = Buffer.from(match[2], "base64");
  return new Response(bytes, { headers: { "content-type": match[1], "cache-control": "no-store" } });
}
