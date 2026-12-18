const ACTIVE_STATUSES = new Set([
  "assigned",
  "in_progress",
  "submitted",
  "revision_required"
]);

const numericTimestamp = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const nextDate = (date) => {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
};

const percentage = (numerator, denominator) =>
  denominator ? Math.round((numerator / denominator) * 100) : 0;

const emptyGroup = (name) => ({
  name,
  totalTasks: 0,
  withinSla: 0,
  submittedWithinSla: 0,
  submittedWithSla: 0,
  breached: 0,
  approachingDeadlines: 0,
  overdueTasks: 0
});

const addToGroup = (groups, key, name, task) => {
  if (!groups.has(key)) groups.set(key, emptyGroup(name));
  const group = groups.get(key);
  group.totalTasks += 1;
  if (task.slaStatus === "within" || task.slaStatus === "met") group.withinSla += 1;
  if (task.firstSubmittedAtMs !== null && task.slaDueAtMs !== null) {
    group.submittedWithSla += 1;
    if (task.slaStatus === "met") group.submittedWithinSla += 1;
  }
  if (task.slaStatus === "breached") group.breached += 1;
  if (task.deadlineStatus === "approaching") group.approachingDeadlines += 1;
  if (task.deadlineStatus === "overdue") group.overdueTasks += 1;
};

const finishGroup = (group) => ({
  ...group,
  compliancePercentage: percentage(group.submittedWithinSla, group.submittedWithSla)
});

export const buildSlaReport = (rows, nowMs, today) => {
  const tomorrow = nextDate(today);
  const tasks = rows.map((row) => {
    const status = String(row.status || "").toLowerCase();
    const isActive = ACTIVE_STATUSES.has(status);
    const slaDueAtMs = numericTimestamp(row.sla_due_at_ms);
    const firstSubmittedAtMs = numericTimestamp(row.first_submitted_at_ms);
    const deadlineDueAtMs = numericTimestamp(row.deadline_due_at_ms);
    let slaStatus = "unconfigured";
    if (slaDueAtMs !== null) {
      if (firstSubmittedAtMs !== null) {
        slaStatus = firstSubmittedAtMs <= slaDueAtMs ? "met" : "breached";
      } else {
        slaStatus = nowMs <= slaDueAtMs ? "within" : "breached";
      }
    }

    let deadlineStatus = "closed";
    if (isActive) {
      if (!row.deadline) deadlineStatus = "no_deadline";
      else if (row.deadline < today) deadlineStatus = "overdue";
      else if (row.deadline <= tomorrow) deadlineStatus = "approaching";
      else deadlineStatus = "upcoming";
    }

    return {
      id: row.task_assignment_id,
      taskId: row.task_id,
      title: row.title,
      priority: row.priority,
      status,
      startDate: row.start_date,
      deadline: row.deadline,
      deadlineDueAtMs,
      deadlineStatus,
      slaDurationHours: row.sla_duration_hours,
      slaDueAtMs,
      firstSubmittedAtMs,
      slaStatus,
      employee: {
        id: row.employee_id,
        name: row.employee_name || "Unassigned"
      },
      department: {
        id: row.department_id,
        name: row.department_name || "Unassigned"
      },
      project: row.project_name
    };
  });

  const byDepartment = new Map();
  const byEmployee = new Map();
  let withinSla = 0;
  let submittedWithSla = 0;
  let submittedWithinSla = 0;

  for (const task of tasks) {
    if (task.slaStatus === "within" || task.slaStatus === "met") withinSla += 1;
    if (task.firstSubmittedAtMs !== null && task.slaDueAtMs !== null) {
      submittedWithSla += 1;
      if (task.slaStatus === "met") submittedWithinSla += 1;
    }
    addToGroup(
      byDepartment,
      task.department.id ?? task.department.name,
      task.department.name,
      task
    );
    addToGroup(byEmployee, task.employee.id, task.employee.name, task);
  }

  return {
    summary: {
      totalTasks: tasks.length,
      withinSla,
      approachingDeadlines: tasks.filter(
        (task) => task.deadlineStatus === "approaching"
      ).length,
      overdueTasks: tasks.filter((task) => task.deadlineStatus === "overdue").length,
      breachedSla: tasks.filter((task) => task.slaStatus === "breached").length,
      compliancePercentage: percentage(submittedWithinSla, submittedWithSla),
      submittedWithSla
    },
    departments: [...byDepartment.values()].map(finishGroup),
    employees: [...byEmployee.values()].map(finishGroup),
    tasks
  };
};
