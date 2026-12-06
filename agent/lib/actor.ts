import type { PublicUser } from "../../lib/types";

type Attributes = Readonly<Record<string, string | readonly string[]>> | undefined;

export function actorFrom(auth: { current?: { principalId?: string; attributes?: Attributes } | null } | undefined): PublicUser {
  const current = auth?.current;
  const attributes = current?.attributes;
  const read = (key: string) => {
    const value = attributes?.[key];
    return typeof value === "string" ? value : "";
  };
  return {
    id: current?.principalId || "desk",
    tenantId: read("tenantId") || "actionpackd",
    name: read("name") || "Sales desk",
    email: read("email") || "desk@example.com",
    role: read("role") === "admin" ? "admin" : "sales",
  };
}
