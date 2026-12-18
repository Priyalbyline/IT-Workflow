
import pool from "../config/database.js";

export const getDashboardSummary = async (req, res) => {
  try {
    const { userId, role } = req.user;

    let sql;
    let params = [];

    if (role === "admin") {
      sql = `
        SELECT
          (SELECT COUNT(*) FROM users u
           JOIN roles r ON r.role_id = u.role_id
           WHERE UPPER(r.role_name) = 'MANAGER' AND u.status = 'active') AS managers,

          (SELECT COUNT(*) FROM users u
           JOIN roles r ON r.role_id = u.role_id
           WHERE UPPER(r.role_name) = 'TEAM_LEAD' AND u.status = 'active') AS team_leads,

          (SELECT COUNT(*) FROM users u
           JOIN roles r ON r.role_id = u.role_id
           WHERE UPPER(r.role_name) = 'EMPLOYEE' AND u.status = 'active') AS employees,

          (SELECT COUNT(*) FROM projects) AS projects,

          (SELECT COUNT(*) FROM tasks) AS tasks,

          (SELECT COUNT(*) FROM task_assignments
           WHERE status = 'approved') AS completed_tasks,

          (SELECT COUNT(*) FROM task_assignments
           WHERE status IN ('assigned','in_progress','revision_required')) AS pending_tasks
      `;
    } else if (role === "manager") {
      sql = `
        SELECT
          (SELECT COUNT(*) FROM teams
           WHERE manager_id = ?) AS teams,

          (SELECT COUNT(*) FROM projects
           WHERE manager_id = ?) AS projects,

          (SELECT COUNT(*) FROM tasks t
           JOIN projects p ON p.project_id = t.project_id
           WHERE p.manager_id = ?) AS tasks,

          (SELECT COUNT(*) FROM task_assignments ta
           JOIN tasks t ON t.task_id = ta.task_id
           JOIN projects p ON p.project_id = t.project_id
           WHERE p.manager_id = ? AND ta.status = 'approved') AS completed_tasks
      `;
      params = [userId, userId, userId, userId];
    } else if (role === "team_lead") {
      sql = `
        SELECT
          (SELECT COUNT(*) FROM teams WHERE team_lead_id = ?) AS teams,

          (SELECT COUNT(*) FROM users WHERE reports_to = ?) AS employees,

          (SELECT COUNT(*) FROM task_assignments ta
           JOIN tasks t ON t.task_id = ta.task_id
           WHERE t.created_by = ?) AS tasks,

          (SELECT COUNT(*) FROM task_assignments ta
           JOIN tasks t ON t.task_id = ta.task_id
           WHERE t.created_by = ? AND ta.status = 'approved') AS completed_tasks
      `;
      params = [userId, userId, userId, userId];
    } else if (role === "employee") {
      sql = `
        SELECT
          COUNT(ta.task_assignment_id) AS tasks,

          COALESCE(SUM(ta.status = 'approved'), 0) AS completed_tasks,

          COALESCE(SUM(ta.status IN ('assigned','in_progress','revision_required')), 0) AS pending_tasks,

          COALESCE(SUM(ta.status <> 'approved' AND t.deadline < CURDATE()), 0) AS overdue_tasks

        FROM task_assignments ta
        JOIN tasks t ON t.task_id = ta.task_id
        WHERE ta.employee_id = ?
      `;
      params = [userId];
    } else {
      return res.status(403).json({
        success: false,
        message: "Invalid role"
      });
    }

    const [rows] = await pool.execute(sql, params);

    res.json({
      success: true,
      role,
      data: rows[0]
    });

  } catch (error) {
    console.error("Dashboard error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load dashboard"
    });
  }
};
