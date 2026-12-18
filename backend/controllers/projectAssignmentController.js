import pool from "../config/database.js";

const positiveId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export const getProjectAssignmentOptions = async (req, res) => {
  try {
    const [projects] = await pool.execute(
      `SELECT p.project_id, p.project_name, p.project_code, p.status,
              p.manager_id,
              CONCAT_WS(' ', manager.first_name, manager.last_name) AS manager_name
       FROM projects p
       LEFT JOIN users manager ON manager.user_id = p.manager_id
       ORDER BY p.project_name`
    );
    const [managers] = await pool.execute(
      `SELECT u.user_id, u.first_name, u.last_name, u.email
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE UPPER(r.role_name) = 'MANAGER' AND u.status = 'active'
       ORDER BY u.first_name, u.last_name`
    );

    return res.json({ success: true, data: { projects, managers } });
  } catch (error) {
    console.error("Unable to load project assignment options:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load projects and managers"
    });
  }
};

export const getProjectAssignments = async (req, res) => {
  try {
    const [assignments] = await pool.execute(
      `SELECT pa.project_assignment_id,
              pa.project_id,
              p.project_name,
              p.project_code,
              pa.user_id AS manager_id,
              CONCAT_WS(' ', manager.first_name, manager.last_name) AS manager_name,
              manager.email AS manager_email,
              pa.assigned_at,
              pa.status
       FROM project_assignments pa
       JOIN projects p ON p.project_id = pa.project_id
       JOIN users manager ON manager.user_id = pa.user_id
       WHERE pa.assignment_role = 'manager' AND pa.status = 'active'
       ORDER BY pa.assigned_at DESC, pa.project_assignment_id DESC`
    );

    return res.json({ success: true, data: assignments });
  } catch (error) {
    console.error("Unable to load project assignments:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load project assignments"
    });
  }
};

export const assignProjectToManager = async (req, res) => {
  const managerId = positiveId(req.body?.managerId);
  const projectId = positiveId(req.body?.projectId);
  const projectName = typeof req.body?.projectName === "string"
    ? req.body.projectName.trim()
    : "";
  const projectCode = typeof req.body?.projectCode === "string"
    ? req.body.projectCode.trim()
    : "";
  const description = typeof req.body?.description === "string"
    ? req.body.description.trim()
    : "";
  const assignedBy = positiveId(req.user?.userId);

  if (!managerId || !assignedBy || (!projectId && !projectName)) {
    return res.status(400).json({
      success: false,
      message: "Select a manager and an existing project or enter a new project name"
    });
  }

  if (projectName.length > 200 || projectCode.length > 50) {
    return res.status(400).json({
      success: false,
      message: "Project name or code is too long"
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [managers] = await connection.execute(
      `SELECT u.user_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE u.user_id = ?
         AND UPPER(r.role_name) = 'MANAGER'
         AND u.status = 'active'
       LIMIT 1`,
      [managerId]
    );
    if (!managers.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Select an active manager account"
      });
    }

    let savedProjectId = projectId;
    if (projectId) {
      const [projects] = await connection.execute(
        "SELECT project_id FROM projects WHERE project_id = ? LIMIT 1",
        [projectId]
      );
      if (!projects.length) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: "The selected project was not found"
        });
      }

      await connection.execute(
        "UPDATE projects SET manager_id = ? WHERE project_id = ?",
        [managerId, projectId]
      );
    } else {
      const [result] = await connection.execute(
        `INSERT INTO projects (project_name, project_code, description, manager_id)
         VALUES (?, ?, ?, ?)`,
        [projectName, projectCode || null, description || null, managerId]
      );
      savedProjectId = result.insertId;
    }

    await connection.execute(
      `UPDATE project_assignments
       SET status = 'removed'
       WHERE project_id = ?
         AND assignment_role = 'manager'
         AND status = 'active'
         AND user_id <> ?`,
      [savedProjectId, managerId]
    );
    await connection.execute(
      `INSERT INTO project_assignments
         (project_id, user_id, assigned_by, assignment_role, status)
       VALUES (?, ?, ?, 'manager', 'active')
       ON DUPLICATE KEY UPDATE
         assigned_by = VALUES(assigned_by),
         assignment_role = 'manager',
         assigned_at = CURRENT_TIMESTAMP,
         status = 'active'`,
      [savedProjectId, managerId, assignedBy]
    );

    await connection.commit();
    return res.status(projectId ? 200 : 201).json({
      success: true,
      message: projectId
        ? "Project assigned to manager"
        : "Project created and assigned to manager",
      data: { projectId: savedProjectId, managerId }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "That project code is already in use"
      });
    }
    console.error("Unable to save project assignment:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to save project assignment"
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

export const getManagerProjectOptions = async (req, res) => {
  const managerId = positiveId(req.user?.userId);
  if (!managerId) {
    return res.status(401).json({
      success: false,
      message: "Authentication required"
    });
  }

  try {
    const [projects] = await pool.execute(
      `SELECT p.project_id, p.project_name, p.project_code, p.description,
              p.status, p.start_date, p.deadline
       FROM projects p
       WHERE p.manager_id = ?
       ORDER BY p.project_name`,
      [managerId]
    );
    const [teamLeads] = await pool.execute(
      `SELECT u.user_id, u.first_name, u.last_name, u.email, u.status,
              (
                SELECT GROUP_CONCAT(DISTINCT team.team_name ORDER BY team.team_name SEPARATOR ', ')
                FROM teams team
                WHERE team.team_lead_id = u.user_id
              ) AS team_names
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE UPPER(r.role_name) = 'TEAM_LEAD' AND u.status = 'active'
       ORDER BY u.first_name, u.last_name`
    );
    const [availableTeamLeads] = await pool.execute(
      `SELECT u.user_id, u.first_name, u.last_name, u.email,
              (
                SELECT GROUP_CONCAT(DISTINCT team.team_name ORDER BY team.team_name SEPARATOR ', ')
                FROM teams team
                WHERE team.team_lead_id = u.user_id
              ) AS team_names
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE UPPER(r.role_name) = 'TEAM_LEAD'
         AND u.status = 'active'
         AND NOT EXISTS (
           SELECT 1 FROM teams assigned_team
           WHERE assigned_team.team_lead_id = u.user_id
             AND assigned_team.status = 'active'
         )
       ORDER BY u.first_name, u.last_name`
    );
    const [employees] = await pool.execute(
      `SELECT u.user_id, u.employee_code, u.first_name, u.last_name,
              u.email, u.phone, u.status, u.department_id, u.team_id,
              department.department_name, team.team_name,
              team.manager_id AS team_manager_id,
              team_lead.user_id AS team_lead_id,
              CONCAT_WS(' ', team_lead.first_name, team_lead.last_name) AS team_lead_name,
              team_lead.email AS team_lead_email
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN departments department ON department.department_id = u.department_id
       LEFT JOIN teams team ON team.team_id = u.team_id
       LEFT JOIN users team_lead ON team_lead.user_id = team.team_lead_id
       WHERE UPPER(r.role_name) = 'EMPLOYEE'
       ORDER BY u.first_name, u.last_name`
    );
    const [leadAssignments] = await pool.execute(
      `SELECT pa.project_assignment_id, pa.project_id, p.project_name,
              pa.user_id AS team_lead_id,
              CONCAT_WS(' ', team_lead.first_name, team_lead.last_name) AS team_lead_name,
              team_lead.email AS team_lead_email, pa.assigned_at
       FROM project_assignments pa
       JOIN projects p ON p.project_id = pa.project_id
       JOIN users team_lead ON team_lead.user_id = pa.user_id
       WHERE p.manager_id = ?
         AND pa.assignment_role = 'team_lead'
         AND pa.status = 'active'
         AND team_lead.status = 'active'
       ORDER BY p.project_name, team_lead.first_name, team_lead.last_name`,
      [managerId]
    );
    const [teams] = await pool.execute(
      `SELECT team.team_id, team.team_name, team.team_code, team.status,
              team.department_id, department.department_name,
              team.team_lead_id,
              CONCAT_WS(' ', team_lead.first_name, team_lead.last_name) AS team_lead_name,
              team_lead.email AS team_lead_email,
              (
                SELECT COUNT(*)
                FROM users member
                JOIN roles member_role ON member_role.role_id = member.role_id
                WHERE member.team_id = team.team_id
                  AND UPPER(member_role.role_name) = 'EMPLOYEE'
              ) AS employee_count
       FROM teams team
       LEFT JOIN departments department ON department.department_id = team.department_id
       JOIN users team_lead ON team_lead.user_id = team.team_lead_id
       WHERE team.manager_id = ?
       ORDER BY team.team_name`,
      [managerId]
    );
    const [departments] = await pool.execute(
      `SELECT department_id, department_name
       FROM departments
       WHERE status = 'active'
       ORDER BY department_name`
    );

    return res.json({
      success: true,
      data: {
        projects,
        teamLeads,
        availableTeamLeads,
        employees,
        leadAssignments,
        teams,
        departments
      }
    });
  } catch (error) {
    console.error("Unable to load manager project data:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load manager project data"
    });
  }
};

export const assignTeamLeadToProject = async (req, res) => {
  const managerId = positiveId(req.user?.userId);
  const projectId = positiveId(req.body?.projectId);
  const teamLeadId = positiveId(req.body?.teamLeadId);

  if (!managerId || !projectId || !teamLeadId) {
    return res.status(400).json({
      success: false,
      message: "Select a project and an active team lead"
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [projects] = await connection.execute(
      `SELECT project_id
       FROM projects
       WHERE project_id = ? AND manager_id = ?
       LIMIT 1
       FOR UPDATE`,
      [projectId, managerId]
    );
    if (!projects.length) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You can only assign team leads to projects assigned to you"
      });
    }

    const [teamLeads] = await connection.execute(
      `SELECT u.user_id, team.manager_id AS current_team_manager_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN teams team ON team.team_id = u.team_id
       WHERE u.user_id = ? AND u.status = 'active'
         AND UPPER(r.role_name) = 'TEAM_LEAD'
       LIMIT 1`,
      [teamLeadId]
    );
    if (!teamLeads.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Select an active team lead account"
      });
    }
    if (
      teamLeads[0].current_team_manager_id !== null &&
      Number(teamLeads[0].current_team_manager_id) !== managerId
    ) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You cannot move a team lead from another manager's team"
      });
    }

    const [existingAssignments] = await connection.execute(
      `SELECT assignment_role
       FROM project_assignments
       WHERE project_id = ? AND user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [projectId, teamLeadId]
    );
    if (
      existingAssignments.length &&
      existingAssignments[0].assignment_role !== "team_lead"
    ) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This user already has a different role on the project"
      });
    }

    await connection.execute(
      `INSERT INTO project_assignments
         (project_id, user_id, assigned_by, assignment_role, status)
       VALUES (?, ?, ?, 'team_lead', 'active')
       ON DUPLICATE KEY UPDATE
         assigned_by = VALUES(assigned_by),
         assigned_at = CURRENT_TIMESTAMP,
         status = 'active'`,
      [projectId, teamLeadId, managerId]
    );

    await connection.commit();
    return res.status(201).json({
      success: true,
      message: "Team lead assigned to project",
      data: { projectId, teamLeadId }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error("Unable to assign team lead:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to assign team lead to project"
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

export const createManagerTeam = async (req, res) => {
  const managerId = positiveId(req.user?.userId);
  const teamName = typeof req.body?.teamName === "string" ? req.body.teamName.trim() : "";
  const teamCode = typeof req.body?.teamCode === "string" ? req.body.teamCode.trim() : "";
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const hasDepartment =
    req.body?.departmentId !== undefined &&
    req.body.departmentId !== null &&
    req.body.departmentId !== "";
  const departmentId = hasDepartment ? positiveId(req.body.departmentId) : null;
  const teamLeadId = positiveId(req.body?.teamLeadId);
  const rawEmployeeIds = Array.isArray(req.body?.employeeIds) ? req.body.employeeIds : [];
  const employeeIds = rawEmployeeIds.map(positiveId);

  if (
    !managerId ||
    !teamName ||
    teamName.length > 100 ||
    teamCode.length > 50 ||
    description.length > 4000 ||
    !teamLeadId ||
    !employeeIds.length ||
    employeeIds.some((id) => !id)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a team name, choose an active team lead, and select at least one employee"
    });
  }
  if (new Set(employeeIds).size !== employeeIds.length) {
    return res.status(400).json({
      success: false,
      message: "An employee can only be selected once"
    });
  }
  if (hasDepartment && departmentId === null) {
    return res.status(400).json({
      success: false,
      message: "Select a valid department"
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [teamLeads] = await connection.execute(
      `SELECT u.user_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE u.user_id = ? AND u.status = 'active'
         AND UPPER(r.role_name) = 'TEAM_LEAD'
       LIMIT 1
       FOR UPDATE`,
      [teamLeadId]
    );
    if (!teamLeads.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Select an active team lead account"
      });
    }

    const [existingLeadTeams] = await connection.execute(
      `SELECT team_id
       FROM teams
       WHERE team_lead_id = ? AND status = 'active'
       LIMIT 1
       FOR UPDATE`,
      [teamLeadId]
    );
    if (existingLeadTeams.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This team lead already leads an active team"
      });
    }

    if (departmentId) {
      const [departments] = await connection.execute(
        "SELECT department_id FROM departments WHERE department_id = ? AND status = 'active' LIMIT 1",
        [departmentId]
      );
      if (!departments.length) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Select an active department"
        });
      }
    }

    const placeholders = employeeIds.map(() => "?").join(", ");
    const [employees] = await connection.execute(
      `SELECT u.user_id, team.manager_id AS current_team_manager_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN teams team ON team.team_id = u.team_id
       WHERE u.user_id IN (${placeholders})
         AND u.status = 'active'
         AND UPPER(r.role_name) = 'EMPLOYEE'
       FOR UPDATE`,
      employeeIds
    );
    if (employees.length !== employeeIds.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Only active employee accounts can be added to a team"
      });
    }
    if (
      employees.some(
        (employee) =>
          employee.current_team_manager_id !== null &&
          Number(employee.current_team_manager_id) !== managerId
      )
    ) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You cannot move an employee from another manager's team"
      });
    }

    const [teamResult] = await connection.execute(
      `INSERT INTO teams
         (team_name, team_code, department_id, manager_id, team_lead_id, description, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [teamName, teamCode || null, departmentId, managerId, teamLeadId, description || null]
    );
    const teamId = teamResult.insertId;
    await connection.execute(
      `UPDATE users
       SET team_id = ?, department_id = COALESCE(?, department_id)
       WHERE user_id = ?`,
      [teamId, departmentId, teamLeadId]
    );
    await connection.execute(
      `UPDATE users
       SET team_id = ?, department_id = COALESCE(?, department_id)
       WHERE user_id IN (${placeholders})`,
      [teamId, departmentId, ...employeeIds]
    );

    await connection.commit();
    return res.status(201).json({
      success: true,
      message: "Team created and employees assigned",
      data: { teamId }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "That team code is already in use"
      });
    }
    console.error("Unable to create manager team:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create team"
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};
