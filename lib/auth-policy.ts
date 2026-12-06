/** Signup rules that do not depend on Better Auth. */

export function emailDomain(email: string): string {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  return at === -1 ? "" : email.trim().toLowerCase().slice(at + 1);
}

export function allowedDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function inviteOnly(): boolean {
  return process.env.INVITE_ONLY === "true";
}

export function signupDecision(input: {
  email: string;
  domains: string[];
  inviteOnly: boolean;
  hasInvite: boolean;
}): { ok: true } | { ok: false; reason: string } {
  const domain = emailDomain(input.email);
  if (!domain || !input.email.includes("@")) return { ok: false, reason: "Enter a valid email address." };
  const domainOk = input.domains.length === 0 || input.domains.includes(domain);
  if (input.inviteOnly && !input.hasInvite) {
    return { ok: false, reason: "This desk is invite-only. Ask an admin for an invite." };
  }
  if (!domainOk && !input.hasInvite) {
    return { ok: false, reason: `Sign-up is limited to ${input.domains.join(", ")}.` };
  }
  return { ok: true };
}
