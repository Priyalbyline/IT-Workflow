import pool from "../config/database.js";
import { buildSlaNotificationEvents } from "./slaReminderPolicy.js";

const activeStatuses = ["assigned", "in_progress", "submitted", "revision_required"];
const schedulerIntervalMs = 5 * 60 * 1000;

const insertNotification = async (
  userId,
  taskAssignmentId,
  type,
  eventDate,
  title,
  message
) => {
  if (!userId) return;
  await pool.execute(
    `INSERT INTO notifications
       (user_id, task_assignment_id, event_type, event_date, title, message)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE notification_id = notification_id`,
    [userId, taskAssignmentId, type, eventDate, title, message]
  );
};

const sendToUsers = async (users, task, type, eventDate, title, message) => {
  const uniqueUserIds = [...new Set(users.map(Number).filter((id) => id > 0))];
  for (const userId of uniqueUserIds) {
    await insertNotification(
      userId,
      task.task_assignment_id,
      type,
      eventDate,
      title,
      message
    );
  }
};

export const runSlaNotificationCycle = async () => {
  const placeholders = activeStatuses.map(() => "?").join(", ");
  const [tasks] = await pool.execute(
    `SELECT
       ta.task_assignment_id,
       ta.employee_id,
       ta.status,
       t.task_title,
       t.priority,
       DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
       DATEDIFF(t.deadline, CURDATE()) AS days_until_deadline,
       DATEDIFF(CURDATE(), t.deadline) AS days_overdue,
       employee.reports_to AS supervisor_id,
       employee_team.team_lead_id,
       p.manager_id
     FROM task_assignments ta
     JOIN tasks t ON t.task_id = ta.task_id
     JOIN projects p ON p.project_id = t.project_id
     JOIN users employee ON employee.user_id = ta.employee_id
     LEFT JOIN teams employee_team ON employee_team.team_id = employee.team_id
     WHERE ta.status IN (${placeholders})
       AND t.deadline IS NOT NULL
       AND t.deadline <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)`,
    activeStatuses
  );
  const [admins] = await pool.query(
    `SELECT u.user_id
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE u.status = 'active' AND UPPER(r.role_name) = 'ADMIN'`
  );
  const [todayRows] = await pool.query(
    "SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today"
  );
  const today = todayRows[0]?.today;

  for (const task of tasks) {
    const events = buildSlaNotificationEvents(
      task,
      today,
      admins.map((admin) => admin.user_id)
    );
    for (const event of events) {
      await sendToUsers(
        event.recipients,
        task,
        event.type,
        event.eventDate,
        event.title,
        event.message
      );
    }
  }

  return { processed: tasks.length };
};

export const startSlaScheduler = () => {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await runSlaNotificationCycle();
      if (result.processed > 0) {
        console.log(`SLA notification cycle processed ${result.processed} open tasks.`);
      }
    } catch (error) {
      console.error("SLA notification cycle failed:", error.code || "DATABASE_ERROR");
    } finally {
      running = false;
    }
  };

  const timer = setInterval(run, schedulerIntervalMs);
  timer.unref();
  void run();
  return timer;
};
