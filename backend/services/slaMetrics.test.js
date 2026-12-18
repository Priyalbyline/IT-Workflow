import assert from "node:assert/strict";
import test from "node:test";
import { buildSlaReport } from "./slaMetrics.js";

const baseTask = {
  task_assignment_id: 21,
  task_id: 12,
  title: "Configure service",
  priority: "urgent",
  status: "in_progress",
  start_date: "2026-12-17",
  deadline: "2026-12-18",
  deadline_due_at_ms: 1797703199000,
  sla_duration_hours: 24,
  sla_due_at_ms: 1797616800000,
  first_submitted_at_ms: null,
  employee_id: 7,
  employee_name: "Pat Employee",
  department_id: 3,
  department_name: "Operations",
  project_name: "Service Desk"
};

test("classifies SLA state and date-only deadline independently", () => {
  const report = buildSlaReport([baseTask], 1797613200000, "2026-12-17");
  assert.equal(report.tasks[0].slaStatus, "within");
  assert.equal(report.tasks[0].deadlineStatus, "approaching");
  assert.equal(report.summary.withinSla, 1);
  assert.equal(report.summary.approachingDeadlines, 1);
});

test("measures compliance by first submission and aggregates by department and employee", () => {
  const onTime = {
    ...baseTask,
    status: "approved",
    first_submitted_at_ms: 1797616000000
  };
  const late = {
    ...baseTask,
    task_assignment_id: 22,
    task_id: 13,
    status: "approved",
    first_submitted_at_ms: 1797618000000
  };
  const report = buildSlaReport([onTime, late], 1797620000000, "2026-12-17");
  assert.equal(report.summary.compliancePercentage, 50);
  assert.equal(report.departments[0].compliancePercentage, 50);
  assert.equal(report.employees[0].submittedWithSla, 2);
  assert.equal(report.employees[0].breached, 1);
});

test("marks overdue open deadlines without counting SLA-unconfigured tasks as compliant", () => {
  const overdue = {
    ...baseTask,
    deadline: "2026-12-16",
    deadline_due_at_ms: 1797530399000,
    sla_due_at_ms: null,
    sla_duration_hours: null
  };
  const report = buildSlaReport([overdue], 1797613200000, "2026-12-17");
  assert.equal(report.tasks[0].deadlineStatus, "overdue");
  assert.equal(report.tasks[0].slaStatus, "unconfigured");
  assert.equal(report.summary.overdueTasks, 1);
  assert.equal(report.summary.compliancePercentage, 0);
});
