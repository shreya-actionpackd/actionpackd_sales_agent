import { defineSchedule } from "eve/schedules";

export default defineSchedule({
  cron: "30 8 * * *",
  timezone: "Asia/Kolkata",
  content:
    "Build today's who-to-approach list for this tenant. Call suggest_daily_plan, then save_daily_plan with a concrete reason and a catalogue product id for each company. Do not send any outreach.",
});
