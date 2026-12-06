import { latestDevLink, devMailboxEnabled } from "@/lib/auth-mail";
import { json } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!devMailboxEnabled()) return json({ error: "Not available." }, 404);
  const email = new URL(request.url).searchParams.get("email") ?? "";
  const url = await latestDevLink(email);
  return json({ url });
}
