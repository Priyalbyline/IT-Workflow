import pool from "../config/database.js";
import { buildSlaReport } from "../services/slaMetrics.js";

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");

const positiveId = (value) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

export const getSlaReport = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role = normalizeRole(req.user?.role);
  if (!userId || !["admin", "manager", "team_lead"].includes(role)) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }

  let scope = "";
  let params = [];
  if (role === "manager") {
    scope = `AND (
      p.manager_id = ?
      OR EXISTS (
        SELECT 1 FROM project_assignments manager_assignment
        WHERE manager_assignment.project_id = p.project_id
          AND manager_assignment.user_id = ?
          AND manager_assignment.assignment_role = 'manager'
          AND manager_assignment.status = 'active'
      )
      OR employee_team.manager_id = ?
      OR EXISTS (
        SELECT 1 FROM users manager_profile
        WHERE manager_profile.user_id = ?
          AND manager_profile.department_id = employee.department_id
      )
    )`;
    params = [userId, userId, userId, userId];
  } else if (role === "team_lead") {
    scope = `AND (
      ta.employee_id = ?
      OR employee.reports_to = ?
      OR employee_team.team_lead_id = ?
      OR EXISTS (
        SELECT 1 FROM project_assignments lead_assignment
        WHERE lead_assignment.project_id = p.project_id
          AND lead_assignment.user_id = ?
          AND lead_assignment.assignment_role = 'team_lead'
          AND lead_assignment.status = 'active'
      )
    )`;
    params = [userId, userId, userId, userId];
  }

  try {
    const [clockRows] = await pool.query(
      "SELECT UNIX_TIMESTAMP(NOW()) * 1000 AS now_ms, DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today"
    );
    const [rows] = await pool.execute(
      `SELECT
         ta.task_assignment_id,
         t.task_id,
         t.task_title AS title,
         t.priority,
         ta.status,
         DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
         DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
         CASE WHEN t.deadline IS NULL THEN NULL
              ELSE UNIX_TIMESTAMP(CONCAT(t.deadline, ' 23:59:59')) * 1000
         END AS deadline_due_at_ms,
         t.sla_duration_hours,
         UNIX_TIMESTAMP(ta.sla_due_at) * 1000 AS sla_due_at_ms,
         UNIX_TIMESTAMP(first_submission.first_submitted_at) * 1000 AS first_submitted_at_ms,
         employee.user_id AS employee_id,
         TRIM(CONCAT_WS(' ', employee.first_name, employee.last_name)) AS employee_name,
         department.department_id,
         department.department_name,
         p.project_name,
         t.created_at
       FROM task_assignments ta
       JOIN tasks t ON t.task_id = ta.task_id
       JOIN projects p ON p.project_id = t.project_id
       JOIN users employee ON employee.user_id = ta.employee_id
       LEFT JOIN teams employee_team ON employee_team.team_id = employee.team_id
       LEFT JOIN departments department ON department.department_id = employee.department_id
       LEFT JOIN (
         SELECT assignment_id, MIN(changed_at) AS first_submitted_at
         FROM task_status_history
         WHERE new_status = 'submitted'
         GROUP BY assignment_id
       ) first_submission ON first_submission.assignment_id = ta.task_assignment_id
       WHERE 1 = 1 ${scope}
       ORDER BY
         (ta.status IN ('assigned', 'in_progress', 'submitted', 'revision_required')) DESC,
         t.deadline IS NULL,
         t.deadline ASC,
         t.task_id DESC`,
      params
    );

    const report = buildSlaReport(
      rows,
      Number(clockRows[0]?.now_ms || Date.now()),
      clockRows[0]?.today || new Date().toISOString().slice(0, 10)
    );
    return res.json({ success: true, data: report });
  } catch (error) {
    console.error("SLA report query failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to load SLA reports"
    });
  }
};
