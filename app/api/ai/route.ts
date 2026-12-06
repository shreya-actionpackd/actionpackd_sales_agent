import { aiConnected, aiModel } from "@/lib/providers";
import { json } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ connected: aiConnected(), provider: "openrouter", model: aiModel() });
}
