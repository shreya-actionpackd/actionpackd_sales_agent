import { SettingsDesk } from "@/components/settings-desk";
import { emailProvider } from "@/lib/auth-mail";
import { aiConnected, aiModel, emailMode, googleEnvReady, razorpayMode, whatsappMode } from "@/lib/providers";
import { requireUser } from "@/lib/server/session";
import { readDb } from "@/lib/store";
import { allowedDomains, inviteOnly } from "@/lib/auth-policy";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const db = await readDb();
  const google = db.google.some((item) => item.userId === user.id);
  const integrations = [
    { name: "Reach (WhatsApp)", state: whatsappMode() === "live" ? "connected" : "not connected", unlocks: "Live WhatsApp sends. Until then, sequences only log a test message." },
    { name: "Email", state: emailMode() === "live" ? "connected" : "not connected", unlocks: emailProvider() === "dev" ? "Verification links print in the server log and on the verify screen." : "Verification, password reset, and live outreach email." },
    { name: "Google Calendar", state: googleEnvReady() && google ? "connected" : "not connected", unlocks: "The in-app calendar reads and writes the signed-in Google calendar." },
    { name: "OpenRouter", state: aiConnected() ? "connected" : "not connected", unlocks: `The assistant. Model ${aiModel()}.` },
    { name: "Razorpay", state: razorpayMode() === "live" ? "connected" : "not connected", unlocks: "Real payment links on quotes. Until then, quotes use a sandbox link." },
  ];
  return (
    <SettingsDesk
      role={user.role}
      domains={allowedDomains()}
      inviteOnly={inviteOnly()}
      integrations={integrations}
    />
  );
}
