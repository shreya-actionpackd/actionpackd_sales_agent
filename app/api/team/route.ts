import { ensureAuthReady } from "@/lib/auth";
import { sendAuthEmail } from "@/lib/auth-mail";
import { listAuthUsers, setAuthUserRole } from "@/lib/auth-users";
import { createInvite } from "@/lib/invites";
import { requestOrigin } from "@/lib/origin";
import { OpsError } from "@/lib/ops";
import { handle, json, requireAdmin, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureAuthReady();
  const actor = await requireApiUser();
  const people = await listAuthUsers();
  return json({ people, you: actor.id });
}

export async function POST(request: Request) {
  return handle(async () => {
    await ensureAuthReady();
    const actor = await requireAdmin();
    const body = (await request.json()) as { email?: string; role?: "admin" | "sales" };
    const email = (body.email ?? "").trim().toLowerCase();
    const role = body.role === "admin" ? "admin" : "sales";
    if (!email.includes("@")) throw new OpsError("Enter an email.");
    await createInvite({ email, role });
    const url = `${requestOrigin(request)}/signup`;
    await sendAuthEmail({
      to: email,
      subject: "You're invited to the Actionpackd sales desk",
      url,
      text: `${actor.name} invited you as ${role}. Create your account with this email address.\n\n${url}\n`,
    });
    return { ok: true };
  });
}

export async function PATCH(request: Request) {
  await ensureAuthReady();
  await requireAdmin();
  const body = (await request.json()) as { id?: string; role?: "admin" | "sales" };
  if (!body.id || (body.role !== "admin" && body.role !== "sales")) throw new OpsError("Choose a person and a role.");
  await setAuthUserRole(body.id, body.role);
  return json({ ok: true });
}
