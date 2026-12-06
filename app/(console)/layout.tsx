import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/server/session";
import { brandFor } from "@/lib/ops";
import { readDb } from "@/lib/store";
import { emailMode, whatsappMode } from "@/lib/providers";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const brand = await brandFor(user.tenantId);
  const db = await readDb();
  const google = db.google.some((item) => item.userId === user.id);
  const messaging = whatsappMode() === "live" || emailMode() === "live" ? "Live send enabled" : "Test mode — nothing is delivered";
  const calendar = google ? "Google Calendar connected" : "Sandbox calendar";
  return (
    <Shell user={user} brandName={brand.brandName} logoUrl={brand.logoUrl} accent={brand.colors.accent} modeLabel={`${messaging} · ${calendar}`}>
      {children}
    </Shell>
  );
}
