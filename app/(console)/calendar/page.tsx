import { CalendarBoard } from "@/components/calendar-board";
import { calendar } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ error?: string; connected?: string }> }) {
  const user = await requireUser();
  const data = await calendar(user);
  const query = await searchParams;
  const notice = query.connected ? "Google Calendar connected." : query.error;
  return <CalendarBoard {...data} notice={notice} />;
}
