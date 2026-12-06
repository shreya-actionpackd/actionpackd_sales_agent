import { type AuthFn, localDev, vercelOidc } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { readCookie, SESSION_COOKIE, userFromToken } from "../../lib/auth";

const appSession: AuthFn<Request> = async (request) => {
  const token = readCookie(request.headers.get("cookie") ?? "", SESSION_COOKIE);
  const user = await userFromToken(token);
  if (!user) return null;
  return {
    authenticator: "app",
    principalId: user.id,
    principalType: "user",
    attributes: {
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
      name: user.name,
    },
  };
};

export default eveChannel({
  auth: [appSession, vercelOidc(), localDev()],
});
