import pool from "../config/database.js";
import {
  deleteStoredSubmissionFiles,
  getStoredSubmissionFilePath,
  storeSubmissionFiles,
  toPublicSubmissionFile,
  validateSubmissionFile
} from "../services/taskSubmissionFiles.js";

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");

const positiveId = (value) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const taskStatusToUi = (status) => {
  const statuses = {
    assigned: "TODO",
    in_progress: "IN_PROGRESS",
    submitted: "SUBMITTED",
    revision_required: "REVISION_REQUESTED",
    approved: "APPROVED",
    on_hold: "ON_HOLD",
    cancelled: "CANCELLED"
  };
  return statuses[String(status || "").toLowerCase()] || "TODO";
};

const priorityToUi = (priority) => {
  const normalized = String(priority || "").toLowerCase();
  return normalized === "urgent" ? "CRITICAL" : normalized.toUpperCase();
};

const readSubmission = (remarks) => {
  if (!remarks) return { url: "", note: "", files: [] };
  try {
    const submission = JSON.parse(remarks);
    return {
      url: typeof submission.url === "string" ? submission.url : "",
      note: typeof submission.note === "string" ? submission.note : "",
      files: Array.isArray(submission.files)
        ? submission.files
            .filter((file) => file && typeof file.id === "string")
            .map(toPublicSubmissionFile)
        : []
    };
  } catch {
    return { url: "", note: String(remarks), files: [] };
  }
};

const canUseProject = async (connection, projectId, userId, role) => {
  if (role === "admin") {
    const [rows] = await connection.execute(
      `SELECT project_id
       FROM projects
       WHERE project_id = ? AND LOWER(COALESCE(status, '')) NOT IN ('completed', 'cancelled')
       LIMIT 1`,
      [projectId]
    );
    return rows.length > 0;
  }

  if (role === "manager") {
    const [rows] = await connection.execute(
      `SELECT p.project_id
       FROM projects p
       WHERE p.project_id = ?
         AND LOWER(COALESCE(p.status, '')) NOT IN ('completed', 'cancelled')
         AND (
           p.manager_id = ?
           OR EXISTS (
             SELECT 1
             FROM project_assignments pa
             WHERE pa.project_id = p.project_id
               AND pa.user_id = ?
               AND pa.assignment_role = 'manager'
               AND pa.status = 'active'
           )
         )
       LIMIT 1`,
      [projectId, userId, userId]
    );
    return rows.length > 0;
  }

  const [rows] = await connection.execute(
    `SELECT p.project_id
     FROM projects p
     WHERE p.project_id = ?
       AND LOWER(COALESCE(p.status, '')) NOT IN ('completed', 'cancelled')
       AND EXISTS (
         SELECT 1
         FROM project_assignments pa
         WHERE pa.project_id = p.project_id
           AND pa.user_id = ?
           AND pa.assignment_role = 'team_lead'
           AND pa.status = 'active'
       )
     LIMIT 1`,
    [projectId, userId]
  );
  return rows.length > 0;
};

const canAssignEmployee = async (connection, projectId, employeeId, userId, role) => {
  if (role === "admin" || role === "manager") return true;

  const [rows] = await connection.execute(
    `SELECT u.user_id
     FROM users u
     LEFT JOIN teams team ON team.team_id = u.team_id
     WHERE u.user_id = ?
       AND (
         u.reports_to = ?
         OR team.team_lead_id = ?
         OR EXISTS (
           SELECT 1
           FROM project_assignments employee_assignment
           JOIN project_assignments lead_assignment
             ON lead_assignment.project_id = employee_assignment.project_id
            AND lead_assignment.user_id = ?
            AND lead_assignment.assignment_role = 'team_lead'
            AND lead_assignment.status = 'active'
           WHERE employee_assignment.project_id = ?
             AND employee_assignment.user_id = u.user_id
             AND employee_assignment.assignment_role = 'employee'
             AND employee_assignment.status = 'active'
         )
       )
     LIMIT 1`,
    [employeeId, userId, userId, userId, projectId]
  );
  return rows.length > 0;
};

const canReviewAssignment = async (connection, assignment, userId, role) => {
  if (role === "admin") return true;
  if (role === "manager") {
    if (Number(assignment.manager_id) === userId) return true;
    const [rows] = await connection.execute(
      `SELECT project_assignment_id
       FROM project_assignments
       WHERE project_id = ? AND user_id = ?
         AND assignment_role = 'manager' AND status = 'active'
       LIMIT 1`,
      [assignment.project_id, userId]
    );
    return rows.length > 0;
  }

  if (
    Number(assignment.reports_to) === userId ||
    Number(assignment.team_lead_id) === userId
  ) {
    return true;
  }
  const [rows] = await connection.execute(
    `SELECT project_assignment_id
     FROM project_assignments
     WHERE project_id = ? AND user_id = ?
       AND assignment_role = 'team_lead' AND status = 'active'
     LIMIT 1`,
    [assignment.project_id, userId]
  );
  return rows.length > 0;
};

const canManageTaskDeadline = async (connection, assignment, userId, role) => {
  if (role !== "manager") {
    return canReviewAssignment(connection, assignment, userId, role);
  }
  if (await canReviewAssignment(connection, assignment, userId, role)) return true;

  const [rows] = await connection.execute(
    `SELECT employee.user_id
     FROM users manager
     JOIN users employee ON employee.user_id = ?
     LEFT JOIN teams team ON team.team_id = employee.team_id
     WHERE manager.user_id = ?
       AND (
         manager.department_id = employee.department_id
         OR team.manager_id = manager.user_id
       )
     LIMIT 1`,
    [assignment.employee_id, userId]
  );
  return rows.length > 0;
};

const getAuthorizedTaskAssignments = async (taskId, userId, role) => {
  const [assignments] = await pool.execute(
    `SELECT
       ta.task_assignment_id,
       ta.employee_id,
       t.project_id,
       t.created_by,
       p.manager_id,
       employee.reports_to,
       team.team_lead_id
     FROM task_assignments ta
     JOIN tasks t ON t.task_id = ta.task_id
     JOIN projects p ON p.project_id = t.project_id
     JOIN users employee ON employee.user_id = ta.employee_id
     LEFT JOIN teams team ON team.team_id = employee.team_id
     WHERE ta.task_id = ?`,
    [taskId]
  );
  const authorized = [];
  for (const assignment of assignments) {
    let allowed = role === "admin";
    if (role === "employee") {
      allowed = Number(assignment.employee_id) === userId;
    } else if (["manager", "team_lead"].includes(role)) {
      allowed = await canReviewAssignment(pool, assignment, userId, role);
    }
    if (allowed) authorized.push(assignment);
  }
  return authorized;
};

const parseHistoryRemarks = (remarks) => {
  if (!remarks) return { note: "", url: "", files: [] };
  try {
    const parsed = JSON.parse(remarks);
    return {
      note: typeof parsed.note === "string" ? parsed.note : "",
      url: typeof parsed.url === "string" ? parsed.url : "",
      files: Array.isArray(parsed.files)
        ? parsed.files
            .filter((file) => file && typeof file.id === "string")
            .map(toPublicSubmissionFile)
        : []
    };
  } catch {
    return { note: String(remarks), url: "", files: [] };
  }
};

export const getTasks = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role = normalizeRole(req.user?.role);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  let visibility = "";
  let params = [];
  if (role === "manager") {
    visibility = `AND (
      p.manager_id = ?
      OR t.created_by = ?
      OR EXISTS (
        SELECT 1 FROM project_assignments pa
        WHERE pa.project_id = p.project_id AND pa.user_id = ?
          AND pa.assignment_role = 'manager' AND pa.status = 'active'
      )
    )`;
    params = [userId, userId, userId];
  } else if (role === "team_lead") {
    visibility = `AND (
      ta.employee_id = ?
      OR t.created_by = ?
      OR EXISTS (
        SELECT 1
        FROM task_assignments scoped_assignment
        JOIN users scoped_employee ON scoped_employee.user_id = scoped_assignment.employee_id
        LEFT JOIN teams scoped_team ON scoped_team.team_id = scoped_employee.team_id
        WHERE scoped_assignment.task_id = t.task_id
          AND (scoped_employee.reports_to = ? OR scoped_team.team_lead_id = ?)
      )
      OR EXISTS (
        SELECT 1 FROM project_assignments pa
        WHERE pa.project_id = p.project_id AND pa.user_id = ?
          AND pa.assignment_role = 'team_lead' AND pa.status = 'active'
      )
    )`;
    params = [userId, userId, userId, userId, userId];
  } else if (role !== "admin") {
    visibility = "AND ta.employee_id = ?";
    params = [userId];
  }

  try {
    const [rows] = await pool.execute(
      `SELECT
         t.task_id AS id,
         t.task_title AS title,
         t.description,
         t.priority,
         COALESCE(ta.status, t.status) AS status,
         t.start_date,
         t.deadline AS due_date,
         t.created_at AS task_created_at,
         t.sla_duration_hours,
         ta.assigned_at,
         ta.completed_at,
         UNIX_TIMESTAMP(ta.sla_due_at) * 1000 AS sla_due_at_ms,
         CASE WHEN t.deadline IS NULL THEN NULL
              ELSE UNIX_TIMESTAMP(CONCAT(t.deadline, ' 23:59:59')) * 1000
         END AS deadline_due_at_ms,
         p.project_id,
         p.project_name AS project_title,
         ta.task_assignment_id AS assignment_id,
         assignee.user_id AS assignee_id,
         TRIM(CONCAT(COALESCE(assignee.first_name, ''), ' ', COALESCE(assignee.last_name, ''))) AS assignee_name,
         assignee.email AS assignee_email,
         assignee_role.role_name AS assignee_role,
         assignee_department.department_name AS assignee_department_name,
         TRIM(CONCAT(COALESCE(assigner.first_name, ''), ' ', COALESCE(assigner.last_name, ''))) AS assigned_by_name,
         TRIM(CONCAT(COALESCE(project_manager.first_name, ''), ' ', COALESCE(project_manager.last_name, ''))) AS manager_name,
         TRIM(CONCAT(COALESCE(team_lead.first_name, ''), ' ', COALESCE(team_lead.last_name, ''))) AS team_lead_name,
         creator.user_id AS creator_id,
         TRIM(CONCAT(COALESCE(creator.first_name, ''), ' ', COALESCE(creator.last_name, ''))) AS creator_name,
         latest_review.comments AS review_feedback,
         latest_review.quality_rating AS rating,
         latest_submission.remarks AS submission_remarks
       FROM tasks t
       JOIN projects p ON p.project_id = t.project_id
       LEFT JOIN task_assignments ta ON ta.task_id = t.task_id
       LEFT JOIN users assignee ON assignee.user_id = ta.employee_id
       LEFT JOIN roles assignee_role ON assignee_role.role_id = assignee.role_id
       LEFT JOIN departments assignee_department ON assignee_department.department_id = assignee.department_id
       LEFT JOIN users assigner ON assigner.user_id = ta.assigned_by
       LEFT JOIN users project_manager ON project_manager.user_id = p.manager_id
       LEFT JOIN teams assignee_team ON assignee_team.team_id = assignee.team_id
       LEFT JOIN users team_lead ON team_lead.user_id = assignee_team.team_lead_id
       LEFT JOIN users creator ON creator.user_id = t.created_by
       LEFT JOIN task_reviews latest_review
         ON latest_review.task_review_id = (
           SELECT MAX(review_row.task_review_id)
           FROM task_reviews review_row
           WHERE review_row.assignment_id = ta.task_assignment_id
         )
       LEFT JOIN task_status_history latest_submission
         ON latest_submission.task_status_history_id = (
           SELECT MAX(history_row.task_status_history_id)
           FROM task_status_history history_row
           WHERE history_row.assignment_id = ta.task_assignment_id
             AND history_row.new_status = 'submitted'
         )
       WHERE 1 = 1 ${visibility}
       ORDER BY t.created_at DESC, t.task_id DESC`,
      params
    );

    const data = rows.map((row) => {
      const submission = readSubmission(row.submission_remarks);
      return {
        id: row.id,
        assignmentId: row.assignment_id,
        title: row.title,
        description: row.description || "",
        priority: priorityToUi(row.priority),
        status: taskStatusToUi(row.status),
        startDate: row.start_date,
        dueDate: row.due_date,
        createdAt: row.task_created_at,
        completedAt: row.completed_at,
        slaDurationHours: row.sla_duration_hours,
        assignedAt: row.assigned_at,
        slaDueAtMs: row.sla_due_at_ms === null ? null : Number(row.sla_due_at_ms),
        deadlineDueAtMs:
          row.deadline_due_at_ms === null ? null : Number(row.deadline_due_at_ms),
        submissionUrl: submission.url,
        submissionNote: submission.note,
        submissionFiles: submission.files,
        reviewFeedback: row.review_feedback || "",
        rating: row.rating,
        project: { id: row.project_id, title: row.project_title },
        assignee: row.assignee_id
          ? {
              id: row.assignee_id,
              name: row.assignee_name.trim(),
              email: row.assignee_email,
              role: row.assignee_role,
              departmentName: row.assignee_department_name
            }
          : null,
        assignedBy: row.assigned_by_name.trim() || null,
        manager: row.manager_name.trim() || null,
        teamLead: row.team_lead_name.trim() || null,
        creator: row.creator_id
          ? { id: row.creator_id, name: row.creator_name.trim() }
          : null
      };
    });

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Task list query failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to load tasks"
    });
  }
};

export const getTaskHistory = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const role = normalizeRole(req.user?.role);
  if (!userId || !taskId) {
    return res.status(400).json({ success: false, message: "A valid task is required" });
  }

  try {
    const assignments = await getAuthorizedTaskAssignments(taskId, userId, role);
    if (!assignments.length) {
      return res.status(404).json({ success: false, message: "Task history not found" });
    }

    const assignmentIds = assignments.map((assignment) => assignment.task_assignment_id);
    const placeholders = assignmentIds.map(() => "?").join(", ");
    const [statusRows] = await pool.execute(
      `SELECT
         history.task_status_history_id AS id,
         history.old_status,
         history.new_status,
         history.remarks,
         history.changed_at AS occurred_at,
         TRIM(CONCAT_WS(' ', actor.first_name, actor.last_name)) AS actor_name
       FROM task_status_history history
       LEFT JOIN users actor ON actor.user_id = history.changed_by
       WHERE history.assignment_id IN (${placeholders})
       ORDER BY history.changed_at DESC, history.task_status_history_id DESC`,
      assignmentIds
    );
    const [reviewRows] = await pool.execute(
      `SELECT
         review.task_review_id AS id,
         review.review_status,
         review.quality_rating,
         review.comments,
         review.reviewed_at AS occurred_at,
         TRIM(CONCAT_WS(' ', reviewer.first_name, reviewer.last_name)) AS actor_name
       FROM task_reviews review
       LEFT JOIN users reviewer ON reviewer.user_id = review.reviewer_id
       WHERE review.assignment_id IN (${placeholders})
       ORDER BY review.reviewed_at DESC, review.task_review_id DESC`,
      assignmentIds
    );

    const events = [
      ...statusRows.map((row) => {
        const details = parseHistoryRemarks(row.remarks);
        return {
          id: `status-${row.id}`,
          type: "status",
          oldStatus: row.old_status,
          status: row.new_status,
          actor: row.actor_name || "System",
          occurredAt: row.occurred_at,
          note: details.note,
          url: details.url,
          files: details.files
        };
      }),
      ...reviewRows.map((row) => ({
        id: `review-${row.id}`,
        type: "review",
        status: row.review_status,
        actor: row.actor_name || "Reviewer",
        occurredAt: row.occurred_at,
        note: row.comments || "",
        rating: row.quality_rating
      }))
    ].sort((first, second) => new Date(second.occurredAt) - new Date(first.occurredAt));

    return res.json({ success: true, data: events });
  } catch (error) {
    console.error("Task history query failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to load task history"
    });
  }
};

export const downloadTaskAttachment = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const attachmentId = String(req.params?.attachmentId || "");
  const role = normalizeRole(req.user?.role);
  if (!userId || !taskId) {
    return res.status(400).json({ success: false, message: "A valid task is required" });
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attachmentId)) {
    return res.status(404).json({ success: false, message: "Attachment not found" });
  }

  try {
    const assignments = await getAuthorizedTaskAssignments(taskId, userId, role);
    if (!assignments.length) {
      return res.status(404).json({ success: false, message: "Attachment not found" });
    }

    const assignmentIds = assignments.map((assignment) => assignment.task_assignment_id);
    const placeholders = assignmentIds.map(() => "?").join(", ");
    const [historyRows] = await pool.execute(
      `SELECT remarks
       FROM task_status_history
       WHERE assignment_id IN (${placeholders})
         AND new_status = 'submitted'
       ORDER BY task_status_history_id DESC`,
      assignmentIds
    );
    let attachment;
    for (const row of historyRows) {
      try {
        const files = JSON.parse(row.remarks || "{}").files;
        attachment = Array.isArray(files)
          ? files.find((file) => file?.id === attachmentId)
          : null;
      } catch {
        attachment = null;
      }
      if (attachment) break;
    }
    if (
      !attachment ||
      typeof attachment.name !== "string" ||
      typeof attachment.storedName !== "string"
    ) {
      return res.status(404).json({ success: false, message: "Attachment not found" });
    }

    const filePath = getStoredSubmissionFilePath(attachment.storedName);
    return res.download(filePath, attachment.name, (error) => {
      if (!error) return;
      console.error("Task attachment download failed:", error.code || "FILE_ERROR");
      if (!res.headersSent) {
        const status = error.code === "ENOENT" ? 404 : 500;
        res.status(status).json({
          success: false,
          message: status === 404 ? "Attachment not found" : "Unable to download attachment"
        });
      }
    });
  } catch (error) {
    console.error("Task attachment lookup failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to download attachment"
    });
  }
};

export const getTaskOptions = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role = normalizeRole(req.user?.role);
  if (!userId || !["admin", "manager", "team_lead"].includes(role)) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }

  let projectScope = "";
  let employeeScope = "";
  let projectParams = [];
  let employeeParams = [];
  if (role === "manager") {
    projectScope = `AND (
      p.manager_id = ?
      OR EXISTS (
        SELECT 1 FROM project_assignments pa
        WHERE pa.project_id = p.project_id AND pa.user_id = ?
          AND pa.assignment_role = 'manager' AND pa.status = 'active'
      )
    )`;
    projectParams = [userId, userId];
  } else if (role === "team_lead") {
    projectScope = `AND EXISTS (
      SELECT 1 FROM project_assignments pa
      WHERE pa.project_id = p.project_id AND pa.user_id = ?
        AND pa.assignment_role = 'team_lead' AND pa.status = 'active'
    )`;
    employeeScope = `AND (
      u.reports_to = ?
      OR employee_team.team_lead_id = ?
      OR EXISTS (
        SELECT 1
        FROM project_assignments employee_assignment
        JOIN project_assignments lead_assignment
          ON lead_assignment.project_id = employee_assignment.project_id
         AND lead_assignment.user_id = ?
         AND lead_assignment.assignment_role = 'team_lead'
         AND lead_assignment.status = 'active'
        WHERE employee_assignment.user_id = u.user_id
          AND employee_assignment.assignment_role = 'employee'
          AND employee_assignment.status = 'active'
      )
    )`;
    projectParams = [userId];
    employeeParams = [userId, userId, userId];
  }

  try {
    const [projects] = await pool.execute(
      `SELECT p.project_id AS id, p.project_name AS title
       FROM projects p
       WHERE LOWER(COALESCE(p.status, '')) NOT IN ('completed', 'cancelled')
         ${projectScope}
       ORDER BY p.project_name`,
      projectParams
    );
    const recipientRoles =
      role === "team_lead" ? "UPPER(r.role_name) = 'EMPLOYEE'" : "UPPER(r.role_name) IN ('EMPLOYEE', 'TEAM_LEAD')";
    const [assignees] = await pool.execute(
      `SELECT u.user_id AS id,
              u.employee_code,
              TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))) AS name,
              u.email,
              UPPER(r.role_name) AS role,
              employee_team.team_name AS team_name,
              CONCAT_WS(' ', team_lead.first_name, team_lead.last_name) AS team_lead_name,
              team_lead.email AS team_lead_email
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN teams employee_team ON employee_team.team_id = u.team_id
       LEFT JOIN users team_lead ON team_lead.user_id = employee_team.team_lead_id
       WHERE u.status = 'active' AND ${recipientRoles}
         ${employeeScope}
       ORDER BY u.first_name, u.last_name`,
      employeeParams
    );

    return res.json({ success: true, data: { projects, assignees } });
  } catch (error) {
    console.error("Task options query failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to load task assignment options"
    });
  }
};

export const createTask = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role = normalizeRole(req.user?.role);
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const projectId = positiveId(req.body?.projectId);
  const assigneeId = positiveId(req.body?.assigneeId);
  const startDate = typeof req.body?.startDate === "string" ? req.body.startDate : "";
  const dueDate = typeof req.body?.dueDate === "string" ? req.body.dueDate : "";
  const rawSlaDuration = req.body?.slaDurationHours;
  const slaDurationHours =
    rawSlaDuration === undefined || rawSlaDuration === null || rawSlaDuration === ""
      ? null
      : Number(rawSlaDuration);
  const priorities = {
    LOW: "low",
    MEDIUM: "medium",
    HIGH: "high",
    CRITICAL: "urgent"
  };
  const priority = priorities[String(req.body?.priority || "").toUpperCase()];

  if (!userId || !["admin", "manager", "team_lead"].includes(role)) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }
  if (!title || title.length > 200 || !projectId || !assigneeId || !priority) {
    return res.status(400).json({
      success: false,
      message: "A valid title, priority, project, and assignee are required"
    });
  }
  if (dueDate && !isValidDate(dueDate)) {
    return res.status(400).json({ success: false, message: "Due date must use YYYY-MM-DD format" });
  }
  if (startDate && !isValidDate(startDate)) {
    return res.status(400).json({ success: false, message: "Start date must use YYYY-MM-DD format" });
  }
  if (startDate && dueDate && startDate > dueDate) {
    return res.status(400).json({ success: false, message: "Deadline must not be before the start date" });
  }
  if (
    slaDurationHours !== null &&
    (!Number.isInteger(slaDurationHours) || slaDurationHours < 1 || slaDurationHours > 8760)
  ) {
    return res.status(400).json({
      success: false,
      message: "SLA duration must be a whole number between 1 and 8760 hours"
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (!(await canUseProject(connection, projectId, userId, role))) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You cannot assign tasks to this project"
      });
    }

    const recipientRoles =
      role === "team_lead" ? ["EMPLOYEE"] : ["EMPLOYEE", "TEAM_LEAD"];
    const placeholders = recipientRoles.map(() => "?").join(", ");
    const [assignees] = await connection.execute(
      `SELECT u.user_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE u.user_id = ? AND u.status = 'active'
         AND UPPER(r.role_name) IN (${placeholders})
       LIMIT 1`,
      [assigneeId, ...recipientRoles]
    );
    if (!assignees.length) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "The selected assignee is not active or eligible"
      });
    }
    if (!(await canAssignEmployee(connection, projectId, assigneeId, userId, role))) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You cannot assign tasks to this employee"
      });
    }

    const [taskResult] = await connection.execute(
      `INSERT INTO tasks
         (project_id, task_title, description, created_by, priority, status,
          start_date, deadline, sla_duration_hours)
       VALUES (?, ?, ?, ?, ?, 'assigned', ?, ?, ?)`,
      [
        projectId,
        title,
        description || null,
        userId,
        priority,
        startDate || null,
        dueDate || null,
        slaDurationHours
      ]
    );
    const taskId = taskResult.insertId;
    const [assignmentResult] = await connection.execute(
      `INSERT INTO task_assignments
         (task_id, employee_id, assigned_by, status)
       VALUES (?, ?, ?, 'assigned')`,
      [taskId, assigneeId, userId]
    );
    if (slaDurationHours !== null) {
      await connection.execute(
        `UPDATE task_assignments
         SET sla_due_at = TIMESTAMPADD(HOUR, ?, COALESCE(assigned_at, CURRENT_TIMESTAMP))
         WHERE task_assignment_id = ?`,
        [slaDurationHours, assignmentResult.insertId]
      );
    }
    await connection.execute(
      `INSERT INTO task_status_history
         (task_id, assignment_id, changed_by, old_status, new_status, remarks)
       VALUES (?, ?, ?, NULL, 'assigned', ?)`,
      [taskId, assignmentResult.insertId, userId, "Task created and assigned"]
    );

    await connection.commit();
    return res.status(201).json({
      success: true,
      message: "Task assigned",
      data: { id: taskId }
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Task creation failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to create and assign task"
    });
  } finally {
    if (connection) connection.release();
  }
};

export const updateTaskSla = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const role = normalizeRole(req.user?.role);
  const startDate = typeof req.body?.startDate === "string" ? req.body.startDate : "";
  const dueDate = typeof req.body?.dueDate === "string" ? req.body.dueDate : "";
  const rawSlaDuration = req.body?.slaDurationHours;
  const slaDurationHours =
    rawSlaDuration === undefined || rawSlaDuration === null || rawSlaDuration === ""
      ? null
      : Number(rawSlaDuration);

  if (!userId || !taskId || !["admin", "manager", "team_lead"].includes(role)) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }
  if (
    (startDate && !isValidDate(startDate)) ||
    (dueDate && !isValidDate(dueDate)) ||
    (startDate && dueDate && startDate > dueDate)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter valid dates and ensure the deadline is not before the start date"
    });
  }
  if (
    slaDurationHours !== null &&
    (!Number.isInteger(slaDurationHours) || slaDurationHours < 1 || slaDurationHours > 8760)
  ) {
    return res.status(400).json({
      success: false,
      message: "SLA duration must be a whole number between 1 and 8760 hours"
    });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [assignments] = await connection.execute(
      `SELECT
         ta.task_assignment_id,
         ta.status,
         ta.employee_id,
         t.project_id,
         p.manager_id,
         employee.department_id,
         employee.reports_to,
         team.team_lead_id
       FROM task_assignments ta
       JOIN tasks t ON t.task_id = ta.task_id
       JOIN projects p ON p.project_id = t.project_id
       JOIN users employee ON employee.user_id = ta.employee_id
       LEFT JOIN teams team ON team.team_id = employee.team_id
       WHERE ta.task_id = ?
       LIMIT 1
       FOR UPDATE`,
      [taskId]
    );
    if (!assignments.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Assigned task not found" });
    }

    const assignment = assignments[0];
    if (!(await canManageTaskDeadline(connection, assignment, userId, role))) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: "You cannot manage this deadline" });
    }
    if (!["assigned", "in_progress", "submitted", "revision_required"].includes(
      String(assignment.status || "").toLowerCase()
    )) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Deadlines can only be changed for open tasks"
      });
    }

    await connection.execute(
      `UPDATE tasks
       SET start_date = ?, deadline = ?, sla_duration_hours = ?
       WHERE task_id = ?`,
      [startDate || null, dueDate || null, slaDurationHours, taskId]
    );
    await connection.execute(
      `UPDATE task_assignments
       SET sla_due_at = CASE
         WHEN ? IS NULL THEN NULL
       ELSE TIMESTAMPADD(HOUR, ?, COALESCE(assigned_at, CURRENT_TIMESTAMP))
       END
       WHERE task_assignment_id = ?`,
      [slaDurationHours, slaDurationHours, assignment.task_assignment_id]
    );

    await connection.commit();
    return res.json({ success: true, message: "Task deadline and SLA updated" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Task SLA update failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to update task deadline and SLA"
    });
  } finally {
    if (connection) connection.release();
  }
};

export const startTask = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const role = normalizeRole(req.user?.role);

  if (!userId || !taskId) {
    return res.status(400).json({ success: false, message: "A valid task is required" });
  }
  if (!["employee", "team_lead"].includes(role)) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [assignments] = await connection.execute(
      `SELECT task_assignment_id, status
       FROM task_assignments
       WHERE task_id = ? AND employee_id = ?
       LIMIT 1
       FOR UPDATE`,
      [taskId, userId]
    );
    if (!assignments.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Assigned task not found" });
    }

    const assignment = assignments[0];
    const oldStatus = String(assignment.status || "").toLowerCase();
    if (oldStatus === "in_progress") {
      await connection.rollback();
      return res.json({ success: true, message: "Task is already in progress" });
    }
    if (!["assigned", "revision_required"].includes(oldStatus)) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This task cannot be started in its current state"
      });
    }

    await connection.execute(
      `UPDATE task_assignments
       SET status = 'in_progress'
       WHERE task_assignment_id = ?`,
      [assignment.task_assignment_id]
    );
    await connection.execute(
      "UPDATE tasks SET status = 'in_progress' WHERE task_id = ?",
      [taskId]
    );
    await connection.execute(
      `INSERT INTO task_status_history
         (task_id, assignment_id, changed_by, old_status, new_status, remarks)
       VALUES (?, ?, ?, ?, 'in_progress', ?)`,
      [taskId, assignment.task_assignment_id, userId, oldStatus, "Assignee started work"]
    );

    await connection.commit();
    return res.json({ success: true, message: "Task started" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Task start failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to start task"
    });
  } finally {
    if (connection) connection.release();
  }
};

export const submitTask = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const submissionUrl =
    typeof req.body?.submissionUrl === "string" ? req.body.submissionUrl.trim() : "";
  const submissionNote =
    typeof req.body?.submissionNote === "string" ? req.body.submissionNote.trim() : "";
  const uploadedFiles = Array.isArray(req.files) ? req.files : [];

  if (!userId || !taskId) {
    return res.status(400).json({ success: false, message: "A valid task is required" });
  }
  if (!submissionUrl && uploadedFiles.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Add a deliverable link or at least one attachment"
    });
  }
  if (submissionUrl) {
    let parsedUrl;
    try {
      parsedUrl = new URL(submissionUrl);
    } catch {
      return res.status(400).json({ success: false, message: "Enter a valid deliverable URL" });
    }
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return res.status(400).json({
        success: false,
        message: "Deliverable URL must use HTTP or HTTPS"
      });
    }
  }
  if (submissionUrl.length > 2048 || submissionNote.length > 4000) {
    return res.status(400).json({ success: false, message: "Submission details are too long" });
  }
  try {
    uploadedFiles.forEach(validateSubmissionFile);
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message
    });
  }

  let connection;
  let storedFiles = [];
  let committed = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [assignments] = await connection.execute(
      `SELECT task_assignment_id, status
       FROM task_assignments
       WHERE task_id = ? AND employee_id = ?
       LIMIT 1
       FOR UPDATE`,
      [taskId, userId]
    );
    if (!assignments.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Assigned task not found" });
    }

    const assignment = assignments[0];
    const oldStatus = String(assignment.status || "").toLowerCase();
    if (!["assigned", "in_progress", "revision_required"].includes(oldStatus)) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: "This task cannot be submitted in its current state" });
    }

    storedFiles = await storeSubmissionFiles(uploadedFiles);
    await connection.execute(
      `UPDATE task_assignments
       SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP
       WHERE task_assignment_id = ?`,
      [assignment.task_assignment_id]
    );
    await connection.execute(
      "UPDATE tasks SET status = 'submitted' WHERE task_id = ?",
      [taskId]
    );
    await connection.execute(
      `INSERT INTO task_status_history
         (task_id, assignment_id, changed_by, old_status, new_status, remarks)
       VALUES (?, ?, ?, ?, 'submitted', ?)`,
      [
        taskId,
        assignment.task_assignment_id,
        userId,
        oldStatus,
        JSON.stringify({ url: submissionUrl, note: submissionNote, files: storedFiles })
      ]
    );

    await connection.commit();
    committed = true;
    return res.json({ success: true, message: "Work submitted for review" });
  } catch (error) {
    if (connection) await connection.rollback();
    if (!committed && storedFiles.length > 0) {
      try {
        await deleteStoredSubmissionFiles(storedFiles);
      } catch (cleanupError) {
        console.error("Task attachment cleanup failed:", cleanupError.code || "FILE_ERROR");
      }
    }
    console.error("Task submission failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to submit task"
    });
  } finally {
    if (connection) connection.release();
  }
};

export const reviewTask = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const taskId = positiveId(req.params?.taskId);
  const role = normalizeRole(req.user?.role);
  const requestedStatus = String(req.body?.status || "").toUpperCase();
  const reviewStatuses = {
    APPROVED: "approved",
    REVISION_REQUESTED: "revision_required"
  };
  const reviewStatus = reviewStatuses[requestedStatus];
  const comments =
    typeof req.body?.reviewFeedback === "string" ? req.body.reviewFeedback.trim() : "";
  const rating =
    req.body?.rating === undefined || req.body?.rating === null
      ? null
      : Number(req.body.rating);

  if (
    !userId ||
    !taskId ||
    !["admin", "manager", "team_lead"].includes(role)
  ) {
    return res.status(403).json({ success: false, message: "You do not have permission" });
  }
  if (!reviewStatus || comments.length > 4000) {
    return res.status(400).json({ success: false, message: "A valid review decision is required" });
  }
  if (
    requestedStatus === "APPROVED" &&
    (rating === null || !Number.isFinite(rating) || rating < 1 || rating > 5)
  ) {
    return res.status(400).json({ success: false, message: "Approval rating must be between 1 and 5" });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [assignments] = await connection.execute(
      `SELECT
         ta.task_assignment_id,
         ta.status,
         ta.employee_id,
         t.project_id,
         t.created_by,
         p.manager_id,
         employee.reports_to,
         team.team_lead_id
       FROM task_assignments ta
       JOIN tasks t ON t.task_id = ta.task_id
       JOIN projects p ON p.project_id = t.project_id
       JOIN users employee ON employee.user_id = ta.employee_id
       LEFT JOIN teams team ON team.team_id = employee.team_id
       WHERE ta.task_id = ?
       LIMIT 1
       FOR UPDATE`,
      [taskId]
    );
    if (!assignments.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Assigned task not found" });
    }

    const assignment = assignments[0];
    if (!(await canReviewAssignment(connection, assignment, userId, role))) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: "You cannot review this task"
      });
    }
    if (String(assignment.status || "").toLowerCase() !== "submitted") {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Only submitted tasks can be reviewed"
      });
    }

    await connection.execute(
      `INSERT INTO task_reviews
         (task_id, assignment_id, reviewer_id, review_status, quality_rating, comments)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        taskId,
        assignment.task_assignment_id,
        userId,
        reviewStatus,
        requestedStatus === "APPROVED" ? rating : null,
        comments || null
      ]
    );
    await connection.execute(
      `UPDATE task_assignments
       SET status = ?,
           completed_at = ${reviewStatus === "approved" ? "CURRENT_TIMESTAMP" : "NULL"}
       WHERE task_assignment_id = ?`,
      [reviewStatus, assignment.task_assignment_id]
    );
    await connection.execute(
      "UPDATE tasks SET status = ? WHERE task_id = ?",
      [reviewStatus, taskId]
    );
    await connection.execute(
      `INSERT INTO task_status_history
         (task_id, assignment_id, changed_by, old_status, new_status, remarks)
       VALUES (?, ?, ?, 'submitted', ?, ?)`,
      [
        taskId,
        assignment.task_assignment_id,
        userId,
        reviewStatus,
        comments || null
      ]
    );

    await connection.commit();
    return res.json({ success: true, message: "Task review saved" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Task review failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to save task review"
    });
  } finally {
    if (connection) connection.release();
  }
};
