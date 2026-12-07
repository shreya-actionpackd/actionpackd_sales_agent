import { type AuthFn, localDev, vercelOidc } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { publicOrigin } from "../../lib/origin";

const appOrigin = publicOrigin() || "http://127.0.0.1:3000";

const appSession: AuthFn<Request> = async (request) => {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie.includes("session_token") && !cookie.includes("better-auth")) return null;
  try {
    const response = await fetch(new URL("/api/auth/get-session", appOrigin), { headers: { cookie } });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      user?: { id?: string; email?: string; name?: string; emailVerified?: boolean; role?: string; tenantId?: string };
    } | null;
    if (!body?.user?.emailVerified || !body.user.id) return null;
    return {
      authenticator: "app",
      principalId: body.user.id,
      principalType: "user",
      attributes: {
        tenantId: body.user.tenantId || "actionpackd",
        role: body.user.role === "admin" ? "admin" : "sales",
        email: body.user.email || "",
        name: body.user.name || "",
      },
    };
  } catch {
    return null;
  }
};

export default eveChannel({
  auth: [appSession, vercelOidc(), localDev()],
});
