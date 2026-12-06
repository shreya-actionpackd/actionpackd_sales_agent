import { defineSchedule } from "eve/schedules";
import { runOutreachAll } from "../../lib/ops";

export default defineSchedule({
  cron: "*/15 * * * *",
  timezone: "Asia/Kolkata",
  async run() {
    await runOutreachAll();
  },
});
