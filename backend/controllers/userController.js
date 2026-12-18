
import pool from "../config/database.js";

export const getUsers = async (req, res) => {
  try {
    const [users] = await pool.execute(
      `SELECT
         u.user_id AS id,
         u.employee_code,
         u.first_name,
         u.last_name,
         u.email,
         u.phone,
         u.status,
         r.role_name,
         d.department_name,
         t.team_name,
         CONCAT_WS(' ', manager.first_name, manager.last_name) AS manager_name,
         manager.email AS manager_email,
         CONCAT_WS(' ', team_lead.first_name, team_lead.last_name) AS team_lead_name,
         team_lead.email AS team_lead_email,
         CONCAT_WS(' ', supervisor.first_name, supervisor.last_name) AS supervisor_name,
         supervisor.email AS supervisor_email
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN departments d ON d.department_id = u.department_id
       LEFT JOIN teams t ON t.team_id = u.team_id
       LEFT JOIN users manager ON manager.user_id = t.manager_id
       LEFT JOIN users team_lead ON team_lead.user_id = t.team_lead_id
       LEFT JOIN users supervisor ON supervisor.user_id = u.reports_to
       ORDER BY u.created_at DESC, u.user_id DESC`
    );

    res.json({
      success: true,
      data: users
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch users"
    });
  }
};

export const getRoles = async (req, res) => {
  try {
    const [roles] = await pool.execute(
      "SELECT role_id AS id, role_name, description FROM roles ORDER BY role_id"
    );

    res.json({
      success: true,
      data: roles
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch roles"
    });
  }
};
