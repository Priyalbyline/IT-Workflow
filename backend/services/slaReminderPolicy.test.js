import assert from "node:assert/strict";
import test from "node:test";
import { buildSlaNotificationEvents } from "./slaReminderPolicy.js";

const task = {
  task_assignment_id: 8,
  employee_id: 10,
  supervisor_id: 11,
  team_lead_id: 12,
  manager_id: 13,
  task_title: "Resolve outage",
  priority: "urgent",
  deadline: "2026-12-17",
  days_until_deadline: 1,
  days_overdue: -1
};

test("sends one-day and due-date reminders to the assignee and responsible leads", () => {
  const tomorrow = buildSlaNotificationEvents(task, "2026-12-16");
  assert.equal(tomorrow.length, 1);
  assert.equal(tomorrow[0].type, "deadline_reminder_1_day");
  assert.deepEqual(tomorrow[0].recipients, [10, 11, 12, 13]);

  const dueToday = buildSlaNotificationEvents(
    { ...task, days_until_deadline: 0 },
    "2026-12-17"
  );
  assert.equal(dueToday[0].type, "deadline_reminder_due_today");
});

test("daily overdue reminders and critical escalations begin after the deadline", () => {
  const events = buildSlaNotificationEvents(
    { ...task, days_until_deadline: -1, days_overdue: 1 },
    "2026-12-18",
    [1]
  );
  assert.deepEqual(
    events.map((event) => event.type),
    ["deadline_reminder_overdue_daily", "critical_task_escalation"]
  );
});

test("critical work escalates to admins after a full day overdue", () => {
  const events = buildSlaNotificationEvents(
    { ...task, days_until_deadline: -2, days_overdue: 2 },
    "2026-12-19",
    [1, 2]
  );
  assert.equal(events.at(-1).type, "critical_task_admin_escalation");
  assert.deepEqual(events.at(-1).recipients, [1, 2]);
});
