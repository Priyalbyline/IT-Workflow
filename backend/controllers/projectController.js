/**
 * Project Controller — matches the actual database schema exactly.
 *
 * Real projects table columns:
 *   project_id, project_name, project_code, description,
 *   manager_id, team_id (added by migration), start_date, deadline,
 *   priority, status ('planning'|'active'|'in_progress'|'on_hold'|'completed'|'cancelled'),
 *   created_at, updated_at
 */
import pool from '../config/database.js';

const positiveId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const safeStr   = (v, max = 255) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const normalise = (r) => String(r || '').toLowerCase().replace(/[\s-]+/g, '_');

const VALID_STATUSES = ['planning','active','in_progress','on_hold','completed','cancelled'];

/* ───────────────────────────────────────────────────────────────────
   GET /api/projects
   Returns all projects visible to the calling user, with live counts.
─────────────────────────────────────────────────────────────────── */
export const getProjects = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role   = normalise(req.user?.role);

  const where  = [];
  const params = [];

  /* Role-scoped visibility */
  if (role === 'manager') {
    where.push('p.manager_id = ?');
    params.push(userId);
  } else if (role === 'team_lead') {
    where.push(`EXISTS (
      SELECT 1 FROM project_assignments pa
      WHERE pa.project_id = p.project_id
        AND pa.user_id = ?
        AND pa.assignment_role = 'team_lead'
        AND pa.status = 'active'
    )`);
    params.push(userId);
  } else if (role === 'employee') {
    where.push(`EXISTS (
      SELECT 1 FROM project_assignments pa
      WHERE pa.project_id = p.project_id
        AND pa.user_id = ?
        AND pa.assignment_role = 'employee'
        AND pa.status = 'active'
    )`);
    params.push(userId);
  }

  /* Optional query filters */
  const statusF = safeStr(req.query.status, 30);
  if (statusF && statusF !== 'all') {
    where.push('p.status = ?');
    params.push(statusF);
  }
  const search = safeStr(req.query.search, 200);
  if (search) {
    where.push('(p.project_name LIKE ? OR p.project_code LIKE ? OR p.description LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  try {
    /* Check whether team_id column exists (added by migration) */
    const [teamCol] = await pool.execute(
      "SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'projects' AND column_name = 'team_id' LIMIT 1"
    );
    const hasTeamId = teamCol.length > 0;

    const teamJoin   = hasTeamId ? 'LEFT JOIN teams t ON t.team_id = p.team_id' : '';
    const teamFields = hasTeamId ? ', p.team_id, t.team_name' : ', NULL AS team_id, NULL AS team_name';

    const [rows] = await pool.execute(
      `SELECT
         p.project_id,
         p.project_name,
         p.project_code,
         p.description,
         p.status,
         p.priority,
         p.start_date,
         p.deadline,
         p.created_at,
         p.manager_id,
         CONCAT_WS(' ', mgr.first_name, mgr.last_name) AS manager_name,
         mgr.email AS manager_email
         ${teamFields},
         (SELECT COUNT(*) FROM tasks tk WHERE tk.project_id = p.project_id)
           AS total_tasks,
         (SELECT COUNT(*) FROM task_assignments ta
          JOIN tasks tk ON tk.task_id = ta.task_id
          WHERE tk.project_id = p.project_id AND ta.status = 'approved')
           AS completed_tasks,
         (SELECT COUNT(*) FROM task_assignments ta
          JOIN tasks tk ON tk.task_id = ta.task_id
          WHERE tk.project_id = p.project_id
            AND ta.status IN ('assigned','in_progress','submitted','revision_required'))
           AS pending_tasks,
         (SELECT COUNT(*) FROM task_assignments ta
          JOIN tasks tk ON tk.task_id = ta.task_id
          WHERE tk.project_id = p.project_id
            AND ta.status NOT IN ('approved','cancelled')
            AND tk.deadline IS NOT NULL
            AND tk.deadline < CURDATE())
           AS overdue_tasks
       FROM projects p
       LEFT JOIN users mgr ON mgr.user_id = p.manager_id
       ${teamJoin}
       ${whereClause}
       ORDER BY p.created_at DESC, p.project_id DESC`,
      params
    );

    const projects = rows.map(r => ({
      ...r,
      progress: Number(r.total_tasks) > 0
        ? Math.round((Number(r.completed_tasks) / Number(r.total_tasks)) * 100)
        : 0,
    }));

    return res.json({ success: true, data: projects });
  } catch (err) {
    console.error('getProjects error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load projects' });
  }
};

/* ───────────────────────────────────────────────────────────────────
   GET /api/projects/stats
─────────────────────────────────────────────────────────────────── */
export const getProjectStats = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role   = normalise(req.user?.role);

  const where  = ['1=1'];
  const params = [];

  if (role === 'manager') {
    where.push('p.manager_id = ?');
    params.push(userId);
  }

  try {
    const [[stats]] = await pool.execute(
      `SELECT
         COUNT(*)                                                AS total_projects,
         SUM(p.status IN ('active','in_progress'))              AS active_projects,
         SUM(p.status = 'planning')                             AS planning_projects,
         SUM(p.status = 'completed')                            AS completed_projects,
         SUM(p.status = 'on_hold')                              AS on_hold_projects,
         SUM(p.status = 'cancelled')                            AS cancelled_projects,
         SUM(p.deadline IS NOT NULL AND p.deadline < CURDATE()
             AND p.status NOT IN ('completed','cancelled'))      AS overdue_projects
       FROM projects p
       WHERE ${where.join(' AND ')}`,
      params
    );
    return res.json({ success: true, data: stats });
  } catch (err) {
    console.error('getProjectStats error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load project stats' });
  }
};

/* ───────────────────────────────────────────────────────────────────
   GET /api/projects/:id
─────────────────────────────────────────────────────────────────── */
export const getProjectById = async (req, res) => {
  const projectId = positiveId(req.params.id);
  if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });

  const userId = positiveId(req.user?.userId);
  const role   = normalise(req.user?.role);

  try {
    /* Check team_id column */
    const [teamCol] = await pool.execute(
      "SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'projects' AND column_name = 'team_id' LIMIT 1"
    );
    const hasTeamId = teamCol.length > 0;
    const teamJoin   = hasTeamId ? 'LEFT JOIN teams t ON t.team_id = p.team_id' : '';
    const teamFields = hasTeamId ? ', p.team_id, t.team_name' : ', NULL AS team_id, NULL AS team_name';

    const [[project]] = await pool.execute(
      `SELECT p.*,
              CONCAT_WS(' ', mgr.first_name, mgr.last_name) AS manager_name,
              mgr.email AS manager_email
              ${teamFields},
              (SELECT COUNT(*) FROM tasks tk WHERE tk.project_id = p.project_id) AS total_tasks,
              (SELECT COUNT(*) FROM task_assignments ta JOIN tasks tk ON tk.task_id = ta.task_id
               WHERE tk.project_id = p.project_id AND ta.status = 'approved') AS completed_tasks
       FROM projects p
       LEFT JOIN users mgr ON mgr.user_id = p.manager_id
       ${teamJoin}
       WHERE p.project_id = ? LIMIT 1`,
      [projectId]
    );

    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    /* Access gate */
    if (role === 'manager' && Number(project.manager_id) !== userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (role === 'team_lead' || role === 'employee') {
      const [[pa]] = await pool.execute(
        'SELECT project_assignment_id FROM project_assignments WHERE project_id = ? AND user_id = ? AND status = "active" LIMIT 1',
        [projectId, userId]
      );
      if (!pa) return res.status(403).json({ success: false, message: 'Access denied' });
    }

    /* Members */
    const [members] = await pool.execute(
      `SELECT pa.project_assignment_id, pa.assignment_role, pa.assigned_at,
              u.user_id, u.first_name, u.last_name, u.email, r.role_name
       FROM project_assignments pa
       JOIN users u ON u.user_id = pa.user_id
       JOIN roles r ON r.role_id = u.role_id
       WHERE pa.project_id = ? AND pa.status = 'active'
       ORDER BY pa.assignment_role, u.first_name`,
      [projectId]
    );

    const progress = Number(project.total_tasks) > 0
      ? Math.round((Number(project.completed_tasks) / Number(project.total_tasks)) * 100)
      : 0;

    return res.json({ success: true, data: { ...project, members, progress } });
  } catch (err) {
    console.error('getProjectById error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load project' });
  }
};

/* ───────────────────────────────────────────────────────────────────
   POST /api/projects
─────────────────────────────────────────────────────────────────── */
export const createProject = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const role   = normalise(req.user?.role);

  const name      = safeStr(req.body?.project_name, 200);
  const code      = safeStr(req.body?.project_code, 50) || null;
  const desc      = safeStr(req.body?.description, 5000) || null;
  const managerId = role === 'manager' ? userId : (positiveId(req.body?.manager_id) ?? null);
  const status    = VALID_STATUSES.includes(req.body?.status) ? req.body.status : 'planning';
  const startDate = safeStr(req.body?.start_date, 10) || null;
  const deadline  = safeStr(req.body?.deadline,   10) || null;
  const priority  = ['low','medium','high','urgent'].includes(req.body?.priority) ? req.body.priority : 'medium';

  if (!name) return res.status(400).json({ success: false, message: 'Project name is required' });

  try {
    if (code) {
      const [[dup]] = await pool.execute('SELECT project_id FROM projects WHERE project_code = ? LIMIT 1', [code]);
      if (dup) return res.status(409).json({ success: false, message: 'Project code already in use' });
    }

    /* Check if team_id column exists */
    const [teamCol] = await pool.execute(
      "SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'projects' AND column_name = 'team_id' LIMIT 1"
    );
    const hasTeamId = teamCol.length > 0;
    const teamId    = hasTeamId ? (positiveId(req.body?.team_id) ?? null) : undefined;

    let sql, values;
    if (hasTeamId) {
      sql = `INSERT INTO projects (project_name, project_code, description, manager_id, team_id, status, priority, start_date, deadline)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      values = [name, code, desc, managerId, teamId, status, priority, startDate, deadline];
    } else {
      sql = `INSERT INTO projects (project_name, project_code, description, manager_id, status, priority, start_date, deadline)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
      values = [name, code, desc, managerId, status, priority, startDate, deadline];
    }

    const [result] = await pool.execute(sql, values);
    const newId = result.insertId;

    /* Auto-assign manager */
    if (managerId) {
      await pool.execute(
        `INSERT IGNORE INTO project_assignments (project_id, user_id, assigned_by, assignment_role, status)
         VALUES (?, ?, ?, 'manager', 'active')`,
        [newId, managerId, userId]
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Project created successfully',
      data: { project_id: newId },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Project code already in use' });
    }
    console.error('createProject error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to create project' });
  }
};

/* ───────────────────────────────────────────────────────────────────
   PUT /api/projects/:id
─────────────────────────────────────────────────────────────────── */
export const updateProject = async (req, res) => {
  const projectId = positiveId(req.params.id);
  const userId    = positiveId(req.user?.userId);
  const role      = normalise(req.user?.role);
  if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });

  try {
    const [[existing]] = await pool.execute(
      'SELECT project_id, manager_id FROM projects WHERE project_id = ? LIMIT 1', [projectId]
    );
    if (!existing) return res.status(404).json({ success: false, message: 'Project not found' });
    if (role === 'manager' && Number(existing.manager_id) !== userId) {
      return res.status(403).json({ success: false, message: 'You can only update your own projects' });
    }

    const fields = [];
    const values = [];

    const textFields = ['project_name','project_code','description','start_date','deadline'];
    textFields.forEach(key => {
      if (req.body?.[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key] === '' ? null : safeStr(req.body[key], 200));
      }
    });
    if (req.body?.status !== undefined && VALID_STATUSES.includes(req.body.status)) {
      fields.push('status = ?'); values.push(req.body.status);
    }
    if (req.body?.priority !== undefined && ['low','medium','high','urgent'].includes(req.body.priority)) {
      fields.push('priority = ?'); values.push(req.body.priority);
    }
    if (role === 'admin' && req.body?.manager_id !== undefined) {
      fields.push('manager_id = ?');
      values.push(positiveId(req.body.manager_id) ?? null);
    }
    if (req.body?.team_id !== undefined) {
      fields.push('team_id = ?');
      values.push(positiveId(req.body.team_id) ?? null);
    }

    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update' });
    values.push(projectId);
    await pool.execute(`UPDATE projects SET ${fields.join(', ')} WHERE project_id = ?`, values);

    return res.json({ success: true, message: 'Project updated successfully' });
  } catch (err) {
    console.error('updateProject error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update project' });
  }
};

/* ───────────────────────────────────────────────────────────────────
   PATCH /api/projects/:id/status
─────────────────────────────────────────────────────────────────── */
export const updateProjectStatus = async (req, res) => {
  const projectId = positiveId(req.params.id);
  const status    = req.body?.status;
  if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  try {
    const [[row]] = await pool.execute('SELECT project_id FROM projects WHERE project_id = ? LIMIT 1', [projectId]);
    if (!row) return res.status(404).json({ success: false, message: 'Project not found' });
    await pool.execute('UPDATE projects SET status = ? WHERE project_id = ?', [status, projectId]);
    return res.json({ success: true, message: 'Project status updated' });
  } catch (err) {
    console.error('updateProjectStatus error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to update status' });
  }
};
