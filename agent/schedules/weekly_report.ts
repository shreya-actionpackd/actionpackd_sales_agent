import { defineSchedule } from "eve/schedules";

export default defineSchedule({
  cron: "45 8 * * 1",
  timezone: "Asia/Kolkata",
  content:
    "Write this week's sales report. Call weekly_report with a short narrative: leads reached, replies, meetings, and revenue against the monthly target. Do not send any outreach.",
});
