import { restoreDefaults, settings, updateSettings } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => settings(await requireApiUser()));
}

export async function PATCH(request: Request) {
  const body = await request.json();
  return handle(async () => updateSettings(await requireApiUser(), body));
}

export async function POST() {
  return handle(async () => {
    await restoreDefaults(await requireApiUser());
    return { ok: true };
  });
}
