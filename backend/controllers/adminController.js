import pool from '../config/database.js';
import bcrypt from 'bcryptjs';

/* ── helpers ─────────────────────────────────────────────────────── */
const positiveId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const safeStr   = (v, max = 255) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const SORT_WHITELIST = new Set([
  'created_at','first_name','last_name','email','employee_code',
  'role_name','department_name','team_name','status','joining_date',
]);

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/overview
   ════════════════════════════════════════════════════════════════════ */
export const getOverview = async (req, res) => {
  try {
    const [[row]] = await pool.execute(`
      SELECT
        (SELECT COUNT(*) FROM users u JOIN roles r ON r.role_id = u.role_id
         WHERE UPPER(r.role_name) = 'MANAGER'   AND u.status = 'active') AS total_managers,
        (SELECT COUNT(*) FROM users u JOIN roles r ON r.role_id = u.role_id
         WHERE UPPER(r.role_name) = 'TEAM_LEAD' AND u.status = 'active') AS total_team_leads,
        (SELECT COUNT(*) FROM users u JOIN roles r ON r.role_id = u.role_id
         WHERE UPPER(r.role_name) = 'EMPLOYEE'  AND u.status = 'active') AS total_employees,
        (SELECT COUNT(*) FROM projects)          AS total_projects,
        (SELECT COUNT(*) FROM tasks)             AS total_tasks,
        (SELECT COUNT(*) FROM task_assignments   WHERE status = 'approved') AS completed_tasks,
        (SELECT COUNT(*) FROM task_assignments
         WHERE status IN ('assigned','in_progress','submitted','revision_required')) AS pending_tasks,
        (SELECT COUNT(*) FROM task_assignments ta
         JOIN tasks t ON t.task_id = ta.task_id
         WHERE ta.status IN ('assigned','in_progress','submitted','revision_required')
           AND t.deadline < CURDATE()) AS overdue_tasks,
        (SELECT COUNT(*) FROM departments)       AS total_departments,
        (SELECT COUNT(*) FROM teams)             AS total_teams
    `);
    return res.json({ success: true, data: row });
  } catch (err) {
    console.error('getOverview:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load overview' });
  }
};

export const getRecentActivity = async (req, res) => {
  const period = String(req.query.period || 'all');
  const periodWhere = {
    all: '1 = 1',
    '7d': 'h.changed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)',
    '30d': 'h.changed_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)',
    month: "h.changed_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')",
  }[period];
  if (!periodWhere) {
    return res.status(400).json({ success: false, message: 'Invalid activity period.' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT h.task_status_history_id AS id,
              h.new_status AS action,
              h.remarks AS details,
              h.changed_at,
              t.task_title AS subject,
              CONCAT_WS(' ', u.first_name, u.last_name) AS actor
       FROM task_status_history h
       JOIN tasks t ON t.task_id = h.task_id
       JOIN users u ON u.user_id = h.changed_by
       WHERE ${periodWhere}
       ORDER BY h.changed_at DESC, h.task_status_history_id DESC
       LIMIT 10`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getRecentActivity:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load recent activity' });
  }
};

export const getProjects = async (_req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.project_id AS id,
              p.project_name AS name,
              p.project_code,
              p.description,
              p.team_id,
              p.status,
              p.start_date,
              p.deadline AS due_date,
              p.created_at,
              manager.department_id AS manager_department_id,
              CONCAT_WS(' ', manager.first_name, manager.last_name) AS owner,
              manager.email AS owner_email,
              (
                SELECT GROUP_CONCAT(DISTINCT team.team_name ORDER BY team.team_name SEPARATOR ', ')
                FROM project_assignments pa
                JOIN users assigned_user ON assigned_user.user_id = pa.user_id
                JOIN teams team ON team.team_id = assigned_user.team_id
                WHERE pa.project_id = p.project_id AND pa.status = 'active'
              ) AS team,
              COUNT(DISTINCT t.task_id) AS task_count,
              COUNT(DISTINCT CASE WHEN ta.status = 'approved' THEN ta.task_assignment_id END) AS completed_tasks,
              CASE
                WHEN COUNT(DISTINCT t.task_id) = 0 THEN 0
                ELSE ROUND(
                  COUNT(DISTINCT CASE WHEN ta.status = 'approved' THEN ta.task_id END)
                  / COUNT(DISTINCT t.task_id) * 100
                )
              END AS progress
       FROM projects p
       LEFT JOIN users manager ON manager.user_id = p.manager_id
       LEFT JOIN tasks t ON t.project_id = p.project_id
       LEFT JOIN task_assignments ta ON ta.task_id = t.task_id
       GROUP BY p.project_id, p.project_name, p.project_code, p.description,
                p.team_id, p.status, p.start_date, p.deadline, p.created_at,
                manager.department_id, manager.first_name, manager.last_name, manager.email
       ORDER BY p.created_at DESC, p.project_id DESC`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getProjects:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load projects' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/users  — paginated, filtered, sortable
   ════════════════════════════════════════════════════════════════════ */
export const getUsers = async (req, res) => {
  const page        = Math.max(1, positiveId(req.query.page) || 1);
  const limit       = Math.min(100, Math.max(1, positiveId(req.query.limit) || 20));
  const offset      = (page - 1) * limit;
  const search      = safeStr(req.query.search, 200);
  const role        = safeStr(req.query.role,   50).toLowerCase();
  const statusQ     = safeStr(req.query.status, 20).toLowerCase();
  const deptId      = positiveId(req.query.department_id);
  const teamId      = positiveId(req.query.team_id);
  const sortRaw     = safeStr(req.query.sort, 50).toLowerCase();
  const sort        = SORT_WHITELIST.has(sortRaw) ? sortRaw : 'u.created_at';
  const orderDir    = req.query.order === 'asc' ? 'ASC' : 'DESC';

  const sortCol = sort.includes('.') ? sort : `u.${sort}`;

  const where  = [];
  const params = [];

  if (search) {
    where.push(`(u.employee_code LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ? OR CONCAT(u.first_name,' ',u.last_name) LIKE ?)`);
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  if (role && role !== 'all') {
    where.push(`UPPER(r.role_name) = ?`);
    params.push(role.toUpperCase());
  }
  if (statusQ && statusQ !== 'all') {
    where.push(`u.status = ?`);
    params.push(statusQ);
  }
  if (deptId) {
    where.push(`u.department_id = ?`);
    params.push(deptId);
  }
  if (teamId) {
    where.push(`u.team_id = ?`);
    params.push(teamId);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN departments d ON d.department_id = u.department_id
       LEFT JOIN teams t ON t.team_id = u.team_id
       ${whereClause}`,
      params
    );

    const [users] = await pool.execute(
      `SELECT
         u.user_id        AS id,
         u.employee_code,
         u.first_name,
         u.last_name,
         u.email,
         u.phone,
         u.role_id,
         r.role_name,
         u.department_id,
         d.department_name,
         u.team_id,
         t.team_name,
         CONCAT_WS(' ', mgr.first_name, mgr.last_name) AS manager_name,
         mgr.email                                      AS manager_email,
         CONCAT_WS(' ', tl.first_name, tl.last_name)   AS team_lead_name,
         tl.email                                       AS team_lead_email,
         CONCAT_WS(' ', sup.first_name, sup.last_name)  AS supervisor_name,
         sup.email                                      AS supervisor_email,
         u.joining_date,
         u.status,
         u.last_login,
         u.created_at
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN departments d  ON d.department_id  = u.department_id
       LEFT JOIN teams t        ON t.team_id        = u.team_id
       LEFT JOIN users mgr      ON mgr.user_id      = t.manager_id
       LEFT JOIN users tl       ON tl.user_id       = t.team_lead_id
       LEFT JOIN users sup      ON sup.user_id      = u.reports_to
       ${whereClause}
       ORDER BY ${sortCol} ${orderDir}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      data: {
        users,
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    console.error('getUsers:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch users' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/users/:id
   ════════════════════════════════════════════════════════════════════ */
export const getUserById = async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid user ID' });

  try {
    const [[user]] = await pool.execute(
      `SELECT
         u.user_id        AS id,
         u.employee_code,
         u.first_name,
         u.last_name,
         u.email,
         u.phone,
         u.role_id,
         r.role_name,
         u.department_id,
         d.department_name,
         u.team_id,
         t.team_name,
         u.reports_to,
         CONCAT_WS(' ', mgr.first_name, mgr.last_name) AS manager_name,
         mgr.email                                      AS manager_email,
         CONCAT_WS(' ', tl.first_name, tl.last_name)   AS team_lead_name,
         tl.email                                       AS team_lead_email,
         CONCAT_WS(' ', sup.first_name, sup.last_name)  AS supervisor_name,
         u.joining_date,
         u.status,
         u.last_login,
         u.created_at,
         /* task stats */
         (SELECT COUNT(*) FROM task_assignments ta WHERE ta.employee_id = u.user_id) AS tasks_assigned,
         (SELECT COUNT(*) FROM task_assignments ta WHERE ta.employee_id = u.user_id AND ta.status = 'approved') AS tasks_completed,
         (SELECT COUNT(*) FROM task_assignments ta WHERE ta.employee_id = u.user_id AND ta.status IN ('assigned','in_progress','submitted','revision_required')) AS tasks_pending,
         (SELECT COUNT(*) FROM task_assignments ta JOIN tasks tk ON tk.task_id = ta.task_id
          WHERE ta.employee_id = u.user_id AND ta.status != 'approved' AND tk.deadline < CURDATE()) AS tasks_overdue,
         (SELECT ROUND(AVG(tr.quality_rating), 1) FROM task_reviews tr
          JOIN task_assignments ta ON ta.task_assignment_id = tr.assignment_id
          WHERE ta.employee_id = u.user_id AND tr.quality_rating IS NOT NULL) AS avg_rating
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN departments d  ON d.department_id = u.department_id
       LEFT JOIN teams t        ON t.team_id       = u.team_id
       LEFT JOIN users mgr      ON mgr.user_id     = t.manager_id
       LEFT JOIN users tl       ON tl.user_id      = t.team_lead_id
       LEFT JOIN users sup      ON sup.user_id     = u.reports_to
       WHERE u.user_id = ?
       LIMIT 1`,
      [id]
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const tasksAssigned = Number(user.tasks_assigned) || 0;
    const tasksCompleted = Number(user.tasks_completed) || 0;
    const productivityScore = tasksAssigned > 0 ? Math.round((tasksCompleted / tasksAssigned) * 100 * 10) / 10 : null;

    return res.json({ success: true, data: { ...user, productivity_score: productivityScore } });
  } catch (err) {
    console.error('getUserById:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch user' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   POST /api/admin/users
   ════════════════════════════════════════════════════════════════════ */
export const createUser = async (req, res) => {
  const employeeCode = safeStr(req.body?.employee_code, 50);
  const firstName    = safeStr(req.body?.first_name, 100);
  const lastName     = safeStr(req.body?.last_name, 100);
  const email        = safeStr(req.body?.email, 150).toLowerCase();
  const phone        = safeStr(req.body?.phone, 20);
  const password     = typeof req.body?.password === 'string' ? req.body.password : '';
  const roleId       = positiveId(req.body?.role_id);
  const departmentId = positiveId(req.body?.department_id) ?? null;
  const teamId       = positiveId(req.body?.team_id) ?? null;
  const reportsTo    = positiveId(req.body?.reports_to) ?? null;
  const joiningDate  = safeStr(req.body?.joining_date, 10) || null;
  const status       = ['active','inactive','suspended'].includes(req.body?.status) ? req.body.status : 'active';

  if (!employeeCode) return res.status(400).json({ success: false, message: 'Employee ID is required' });
  if (!firstName)    return res.status(400).json({ success: false, message: 'First name is required' });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ success: false, message: 'Valid email is required' });
  if (!password || password.length < 6)
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  if (!roleId) return res.status(400).json({ success: false, message: 'Role is required' });

  try {
    /* duplicate checks */
    const [[emailCheck]] = await pool.execute(
      'SELECT user_id FROM users WHERE email = ? LIMIT 1', [email]
    );
    if (emailCheck) return res.status(409).json({ success: false, message: 'Email is already in use' });

    const [[codeCheck]] = await pool.execute(
      'SELECT user_id FROM users WHERE employee_code = ? LIMIT 1', [employeeCode]
    );
    if (codeCheck) return res.status(409).json({ success: false, message: 'Employee ID is already in use' });

    /* role validation */
    const [[role]] = await pool.execute('SELECT role_id FROM roles WHERE role_id = ? LIMIT 1', [roleId]);
    if (!role) return res.status(400).json({ success: false, message: 'Invalid role' });

    if (teamId) {
      const [[team]] = await pool.execute('SELECT team_id FROM teams WHERE team_id = ? LIMIT 1', [teamId]);
      if (!team) return res.status(400).json({ success: false, message: 'Selected team does not exist. Create the team before assigning it.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      `INSERT INTO users
         (employee_code, first_name, last_name, email, phone, password_hash,
          role_id, department_id, team_id, reports_to, joining_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employeeCode, firstName, lastName || null, email, phone || null, passwordHash,
       roleId, departmentId, teamId, reportsTo, joiningDate, status]
    );

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: { id: result.insertId },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Employee ID or email already exists' });
    }
    console.error('createUser:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to create user' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   PUT /api/admin/users/:id
   ════════════════════════════════════════════════════════════════════ */
export const updateUser = async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid user ID' });

  const employeeCode = safeStr(req.body?.employee_code, 50);
  const firstName    = safeStr(req.body?.first_name, 100);
  const lastName     = safeStr(req.body?.last_name, 100);
  const email        = safeStr(req.body?.email, 150).toLowerCase();
  const phone        = safeStr(req.body?.phone, 20);
  const roleId       = positiveId(req.body?.role_id);
  const departmentId = req.body?.department_id !== undefined ? (positiveId(req.body.department_id) ?? null) : undefined;
  const teamId       = req.body?.team_id !== undefined ? (positiveId(req.body.team_id) ?? null) : undefined;
  const reportsTo    = req.body?.reports_to !== undefined ? (positiveId(req.body.reports_to) ?? null) : undefined;
  const joiningDate  = safeStr(req.body?.joining_date, 10) || null;
  const status       = ['active','inactive','suspended'].includes(req.body?.status) ? req.body.status : undefined;

  if (!firstName) return res.status(400).json({ success: false, message: 'First name is required' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ success: false, message: 'Invalid email address' });

  try {
    const [[existing]] = await pool.execute('SELECT user_id FROM users WHERE user_id = ? LIMIT 1', [id]);
    if (!existing) return res.status(404).json({ success: false, message: 'User not found' });

    if (email) {
      const [[emailCheck]] = await pool.execute(
        'SELECT user_id FROM users WHERE email = ? AND user_id != ? LIMIT 1', [email, id]
      );
      if (emailCheck) return res.status(409).json({ success: false, message: 'Email is already in use' });
    }
    if (employeeCode) {
      const [[codeCheck]] = await pool.execute(
        'SELECT user_id FROM users WHERE employee_code = ? AND user_id != ? LIMIT 1', [employeeCode, id]
      );
      if (codeCheck) return res.status(409).json({ success: false, message: 'Employee ID is already in use' });
    }
    if (teamId) {
      const [[team]] = await pool.execute('SELECT team_id FROM teams WHERE team_id = ? LIMIT 1', [teamId]);
      if (!team) return res.status(400).json({ success: false, message: 'Selected team does not exist. Create the team before assigning it.' });
    }

    const fields = [];
    const values = [];
    if (employeeCode)            { fields.push('employee_code = ?');  values.push(employeeCode); }
    if (firstName)               { fields.push('first_name = ?');     values.push(firstName); }
                                   fields.push('last_name = ?');      values.push(lastName || null);
    if (email)                   { fields.push('email = ?');          values.push(email); }
                                   fields.push('phone = ?');          values.push(phone || null);
    if (roleId)                  { fields.push('role_id = ?');        values.push(roleId); }
    if (departmentId !== undefined){ fields.push('department_id = ?');values.push(departmentId); }
    if (teamId !== undefined)    { fields.push('team_id = ?');        values.push(teamId); }
    if (reportsTo !== undefined) { fields.push('reports_to = ?');     values.push(reportsTo); }
    if (joiningDate)             { fields.push('joining_date = ?');   values.push(joiningDate); }
    if (status)                  { fields.push('status = ?');         values.push(status); }

    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update' });

    values.push(id);
    await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE user_id = ?`, values);

    return res.json({ success: true, message: 'User updated successfully' });
  } catch (err) {
    console.error('updateUser:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update user' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   PATCH /api/admin/users/:id/status
   ════════════════════════════════════════════════════════════════════ */
export const toggleUserStatus = async (req, res) => {
  const id     = positiveId(req.params.id);
  const status = req.body?.status;
  if (!id) return res.status(400).json({ success: false, message: 'Invalid user ID' });
  if (!['active','inactive','suspended'].includes(status))
    return res.status(400).json({ success: false, message: 'Status must be active, inactive, or suspended' });

  try {
    const [[user]] = await pool.execute('SELECT user_id FROM users WHERE user_id = ? LIMIT 1', [id]);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    await pool.execute('UPDATE users SET status = ? WHERE user_id = ?', [status, id]);
    return res.json({ success: true, message: `Account status set to ${status}` });
  } catch (err) {
    console.error('toggleUserStatus:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update status' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/departments
   ════════════════════════════════════════════════════════════════════ */
export const getDepartments = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT d.department_id, d.department_name,
              COALESCE(d.status, 'active') AS status,
              (SELECT COUNT(*) FROM users u WHERE u.department_id = d.department_id) AS employee_count,
              (SELECT COUNT(*) FROM teams t WHERE t.department_id = d.department_id) AS team_count
       FROM departments d
       ORDER BY d.department_name`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getDepartments:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch departments' });
  }
};

export const createDepartment = async (req, res) => {
  const departmentName = safeStr(req.body?.department_name, 100);
  if (!departmentName) {
    return res.status(400).json({ success: false, message: 'Department name is required' });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO departments (department_name, status) VALUES (?, 'active')`,
      [departmentName]
    );
    return res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: { department_id: result.insertId, department_name: departmentName, status: 'active' },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'A department with that name already exists' });
    }
    console.error('createDepartment:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to create department' });
  }
};

export const updateDepartment = async (req, res) => {
  const departmentId = positiveId(req.params.id);
  const departmentName = safeStr(req.body?.department_name, 100);
  if (!departmentId) {
    return res.status(400).json({ success: false, message: 'Invalid department ID' });
  }
  if (!departmentName) {
    return res.status(400).json({ success: false, message: 'Department name is required' });
  }

  try {
    const [[department]] = await pool.execute(
      'SELECT department_id FROM departments WHERE department_id = ? LIMIT 1',
      [departmentId]
    );
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }
    await pool.execute(
      'UPDATE departments SET department_name = ? WHERE department_id = ?',
      [departmentName, departmentId]
    );
    return res.json({ success: true, message: 'Department updated successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'A department with that name already exists' });
    }
    console.error('updateDepartment:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update department' });
  }
};

export const setDepartmentStatus = async (req, res) => {
  const departmentId = positiveId(req.params.id);
  const status = req.body?.status;
  if (!departmentId) {
    return res.status(400).json({ success: false, message: 'Invalid department ID' });
  }
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Status must be active or inactive' });
  }

  try {
    const [[department]] = await pool.execute(
      'SELECT department_id FROM departments WHERE department_id = ? LIMIT 1',
      [departmentId]
    );
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }
    await pool.execute(
      'UPDATE departments SET status = ? WHERE department_id = ?',
      [status, departmentId]
    );
    return res.json({ success: true, message: `Department ${status === 'active' ? 'activated' : 'archived'} successfully` });
  } catch (err) {
    console.error('setDepartmentStatus:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update department status' });
  }
};

export const assignDepartmentMember = async (req, res) => {
  const departmentId = positiveId(req.params.id);
  const userId = positiveId(req.body?.user_id);
  if (!departmentId || !userId) {
    return res.status(400).json({ success: false, message: 'A valid department and user are required' });
  }

  try {
    const [[department]] = await pool.execute(
      'SELECT department_id FROM departments WHERE department_id = ? LIMIT 1',
      [departmentId]
    );
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }
    const [[user]] = await pool.execute(
      'SELECT user_id, team_id, status FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Only active users can be assigned to a department' });
    }

    let teamId = user.team_id;
    if (teamId) {
      const [[team]] = await pool.execute(
        'SELECT department_id FROM teams WHERE team_id = ? LIMIT 1',
        [teamId]
      );
      if (!team || Number(team.department_id) !== departmentId) teamId = null;
    }
    await pool.execute(
      'UPDATE users SET department_id = ?, team_id = ? WHERE user_id = ?',
      [departmentId, teamId, userId]
    );
    return res.json({ success: true, message: 'Member assigned to department' });
  } catch (err) {
    console.error('assignDepartmentMember:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to assign member to department' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/teams
   ════════════════════════════════════════════════════════════════════ */
export const getTeams = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
         t.team_id,
         t.team_name,
         t.team_code,
         t.department_id,
         COALESCE(t.status, 'active') AS status,
         d.department_name,
         CONCAT_WS(' ', mgr.first_name, mgr.last_name) AS manager_name,
         mgr.email                                      AS manager_email,
         CONCAT_WS(' ', tl.first_name, tl.last_name)   AS team_lead_name,
         tl.email                                       AS team_lead_email,
         (SELECT COUNT(*) FROM users emp
          JOIN roles er ON er.role_id = emp.role_id
          WHERE emp.team_id = t.team_id AND UPPER(er.role_name) = 'EMPLOYEE') AS employee_count
       FROM teams t
       LEFT JOIN departments d ON d.department_id = t.department_id
       LEFT JOIN users mgr     ON mgr.user_id     = t.manager_id
       LEFT JOIN users tl      ON tl.user_id      = t.team_lead_id
       ORDER BY t.team_name`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getTeams:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch teams' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/managers
   ════════════════════════════════════════════════════════════════════ */
export const getManagers = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.user_id AS id,
              u.employee_code,
              CONCAT_WS(' ', u.first_name, u.last_name) AS name,
              u.email
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE UPPER(r.role_name) = 'MANAGER' AND u.status = 'active'
       ORDER BY u.first_name, u.last_name`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getManagers:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch managers' });
  }
};

/* ════════════════════════════════════════════════════════════════════
   GET /api/admin/productivity
   ════════════════════════════════════════════════════════════════════ */
export const getProductivity = async (req, res) => {
  const roleFilter = safeStr(req.query.role, 50).toLowerCase();
  const deptId     = positiveId(req.query.department_id);

  const where  = [`UPPER(r.role_name) IN ('EMPLOYEE','TEAM_LEAD','MANAGER')`];
  const params = [];

  if (roleFilter && roleFilter !== 'all') {
    where.push(`UPPER(r.role_name) = ?`);
    params.push(roleFilter.toUpperCase());
  }
  if (deptId) {
    where.push(`u.department_id = ?`);
    params.push(deptId);
  }

  const whereClause = `WHERE ${where.join(' AND ')}`;

  try {
    const [rows] = await pool.execute(
      `SELECT
         u.user_id AS id,
         u.employee_code,
         CONCAT_WS(' ', u.first_name, u.last_name) AS name,
         u.email,
         r.role_name,
         d.department_name,
         t.team_name,
         COUNT(ta.task_assignment_id)                                        AS tasks_assigned,
         SUM(ta.status = 'approved')                                         AS tasks_completed,
         SUM(ta.status IN ('assigned','in_progress','submitted','revision_required')) AS tasks_pending,
         SUM(ta.status != 'approved' AND tk.deadline < CURDATE())            AS tasks_overdue,
         ROUND(AVG(tr.quality_rating), 1)                                    AS avg_rating,
         IF(COUNT(ta.task_assignment_id) = 0, NULL,
            ROUND(SUM(ta.status = 'approved') / COUNT(ta.task_assignment_id) * 100, 1)
         )                                                                   AS productivity_score
       FROM users u
       JOIN roles r       ON r.role_id       = u.role_id
       LEFT JOIN departments d ON d.department_id = u.department_id
       LEFT JOIN teams t       ON t.team_id       = u.team_id
       LEFT JOIN task_assignments ta ON ta.employee_id = u.user_id
       LEFT JOIN tasks tk            ON tk.task_id     = ta.task_id
       LEFT JOIN task_reviews tr     ON tr.assignment_id = ta.task_assignment_id
       ${whereClause}
       GROUP BY u.user_id, u.employee_code, u.first_name, u.last_name, u.email,
                r.role_name, d.department_name, t.team_name
       ORDER BY productivity_score DESC, tasks_completed DESC, u.first_name`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getProductivity:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to fetch productivity data' });
  }
};
