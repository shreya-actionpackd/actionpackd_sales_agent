import { ensureAuthReady, openAuthDatabase } from "@/lib/auth";
import { sendAuthEmail } from "@/lib/auth-mail";
import { createInvite } from "@/lib/invites";
import { OpsError } from "@/lib/ops";
import { handle, json, requireAdmin, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

type Row = { id: string; name: string; email: string; role: string; emailVerified: number };

export async function GET() {
  await ensureAuthReady();
  const actor = await requireApiUser();
  const database = openAuthDatabase();
  const people = database.prepare("select id, name, email, role, emailVerified from user").all() as Row[];
  return json({
    people: people.map((person) => ({
      id: person.id,
      name: person.name,
      email: person.email,
      role: person.role === "admin" ? "admin" : "sales",
      verified: Boolean(person.emailVerified),
    })),
    you: actor.id,
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    await ensureAuthReady();
    const actor = await requireAdmin();
    const body = (await request.json()) as { email?: string; role?: "admin" | "sales" };
    const email = (body.email ?? "").trim().toLowerCase();
    const role = body.role === "admin" ? "admin" : "sales";
    if (!email.includes("@")) throw new OpsError("Enter an email.");
    const database = openAuthDatabase();
    const { token } = createInvite(database, { email, role });
    const origin = new URL(request.url).origin;
    const url = `${origin}/signup?invite=${token}`;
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
  const database = openAuthDatabase();
  database.prepare("update user set role = ? where id = ?").run(body.role, body.id);
  return json({ ok: true });
}
