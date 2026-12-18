
import pool from '../config/database.js';

/* ── helpers ──────────────────────────────────────────────────────── */
const posId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const norm  = (v) => String(v || '').toLowerCase().replace(/[\s-]+/g, '_');
const safeStr = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function eventColor(status, deadline) {
  const s = norm(status);
  if (['approved', 'completed', 'done'].includes(s)) return 'green';
  if (['cancelled'].includes(s)) return 'grey';
  if (!deadline) return 'blue';
  const d = new Date(deadline);
  if (isNaN(d.getTime())) return 'blue';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dDay  = new Date(d); dDay.setHours(0, 0, 0, 0);
  if (dDay < today)  return 'red';
  if (dDay.getTime() === today.getTime()) return 'orange';
  return 'blue';
}

function isoDate(v) {
  if (!v) return null;
  // If MySQL returned a Date object (DATE column), read local components
  // to avoid UTC-offset shifting the date (e.g. UTC+5:30 would shift midnight back one day)
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  // Plain string (already YYYY-MM-DD) — return as-is after basic validation
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

/* ══════════════════════════════════════════════════════════════════
   GET /api/calendar
   Query params: from, to, project, assignee, priority, status
   ══════════════════════════════════════════════════════════════════ */
export async function getCalendarEvents(req, res) {
  const userId = posId(req.user?.userId);
  const role   = norm(req.user?.role);
  if (!userId) return res.status(401).json({ success: false, message: 'Authentication required.' });

  const from     = safeStr(req.query.from,     12);
  const to       = safeStr(req.query.to,       12);
  const projectF = posId(req.query.project);
  const assigneeF= posId(req.query.assignee);
  const priorityF= safeStr(req.query.priority, 20);
  const statusF  = safeStr(req.query.status,   30);

  try {
    /* ── Task events ──────────────────────────────────────────── */
    const taskWhere  = [];
    const taskParams = [];

    /* Role scoping */
    if (role === 'manager') {
      taskWhere.push(`(
        p.manager_id = ?
        OR EXISTS (
          SELECT 1 FROM project_assignments pa
          WHERE pa.project_id = p.project_id AND pa.user_id = ?
            AND pa.assignment_role = 'manager' AND pa.status = 'active'
        )
      )`);
      taskParams.push(userId, userId);
    } else if (role === 'team_lead') {
      taskWhere.push(`(
        ta.employee_id = ?
        OR EXISTS (
          SELECT 1
          FROM task_assignments scoped_ta
          JOIN users scoped_emp ON scoped_emp.user_id = scoped_ta.employee_id
          LEFT JOIN teams scoped_tm ON scoped_tm.team_id = scoped_emp.team_id
          WHERE scoped_ta.task_id = t.task_id
            AND (scoped_emp.reports_to = ? OR scoped_tm.team_lead_id = ?)
        )
        OR EXISTS (
          SELECT 1 FROM project_assignments pa
          WHERE pa.project_id = p.project_id AND pa.user_id = ?
            AND pa.assignment_role = 'team_lead' AND pa.status = 'active'
        )
      )`);
      taskParams.push(userId, userId, userId, userId);
    } else if (role === 'employee') {
      taskWhere.push('ta.employee_id = ?');
      taskParams.push(userId);
    }
    /* admin: no extra scoping */

    /* Filters */
    if (from) { taskWhere.push('t.deadline >= ?'); taskParams.push(from); }
    if (to)   { taskWhere.push('t.deadline <= ?'); taskParams.push(to); }
    if (projectF)  { taskWhere.push('p.project_id = ?');  taskParams.push(projectF); }
    if (assigneeF) { taskWhere.push('ta.employee_id = ?'); taskParams.push(assigneeF); }
    if (priorityF) { taskWhere.push('t.priority = ?');    taskParams.push(priorityF); }
    if (statusF)   { taskWhere.push('COALESCE(ta.status, t.status) = ?'); taskParams.push(statusF); }

    /* Only include tasks that have a deadline */
    taskWhere.push('t.deadline IS NOT NULL');

    const taskWhereClause = taskWhere.length ? `WHERE ${taskWhere.join(' AND ')}` : '';

    const [taskRows] = await pool.execute(
      `SELECT
         t.task_id,
         t.task_title,
         t.deadline,
         t.priority,
         COALESCE(ta.status, t.status) AS status,
         p.project_id,
         p.project_name,
         ta.task_assignment_id,
         ta.employee_id AS assignee_id,
         TRIM(CONCAT(COALESCE(a.first_name,''), ' ', COALESCE(a.last_name,''))) AS assignee_name,
         ta.assigned_by
       FROM tasks t
       JOIN projects p ON p.project_id = t.project_id
       LEFT JOIN task_assignments ta ON ta.task_id = t.task_id
       LEFT JOIN users a ON a.user_id = ta.employee_id
       ${taskWhereClause}
       ORDER BY t.deadline ASC`,
      taskParams
    );

    /* ── Project deadline events (admin + manager only) ───────── */
    let projectRows = [];
    if (['admin', 'manager'].includes(role)) {
      const projWhere  = ['p.deadline IS NOT NULL'];
      const projParams = [];

      if (role === 'manager') {
        projWhere.push(`(
          p.manager_id = ?
          OR EXISTS (
            SELECT 1 FROM project_assignments pa
            WHERE pa.project_id = p.project_id AND pa.user_id = ?
              AND pa.assignment_role = 'manager' AND pa.status = 'active'
          )
        )`);
        projParams.push(userId, userId);
      }
      if (from) { projWhere.push('p.deadline >= ?'); projParams.push(from); }
      if (to)   { projWhere.push('p.deadline <= ?'); projParams.push(to); }
      if (projectF) { projWhere.push('p.project_id = ?'); projParams.push(projectF); }
      if (statusF)  { projWhere.push('p.status = ?');     projParams.push(statusF); }

      const [pRows] = await pool.execute(
        `SELECT
           p.project_id,
           p.project_name,
           p.deadline,
           p.status,
           TRIM(CONCAT(COALESCE(m.first_name,''), ' ', COALESCE(m.last_name,''))) AS manager_name
         FROM projects p
         LEFT JOIN users m ON m.user_id = p.manager_id
         WHERE ${projWhere.join(' AND ')}
         ORDER BY p.deadline ASC`,
        projParams
      );
      projectRows = pRows;
    }

    /* ── Build filter-option lists ────────────────────────────── */
    const projectsForFilter = await getFilterProjects(userId, role);
    const assigneesForFilter = role === 'employee' ? [] : await getFilterAssignees(userId, role);

    /* ── Shape events ─────────────────────────────────────────── */
    const events = [];

    for (const row of taskRows) {
      const dateStr = isoDate(row.deadline);
      events.push({
        id:            `task-${row.task_id}-${row.task_assignment_id || 0}`,
        type:          'task',
        taskId:        row.task_id,
        assignmentId:  row.task_assignment_id || null,
        title:         row.task_title,
        start:         dateStr,
        end:           dateStr,
        status:        norm(row.status),
        priority:      norm(row.priority),
        projectId:     row.project_id,
        projectTitle:  row.project_name,
        assigneeId:    row.assignee_id || null,
        assigneeName:  row.assignee_name?.trim() || null,
        color:         eventColor(row.status, row.deadline),
      });
    }

    for (const row of projectRows) {
      const dateStr = isoDate(row.deadline);
      events.push({
        id:            `project-${row.project_id}`,
        type:          'project',
        taskId:        null,
        assignmentId:  null,
        title:         `📁 ${row.project_name}`,
        start:         dateStr,
        end:           dateStr,
        status:        norm(row.status),
        priority:      null,
        projectId:     row.project_id,
        projectTitle:  row.project_name,
        assigneeId:    null,
        assigneeName:  row.manager_name?.trim() || null,
        color:         eventColor(row.status, row.deadline),
      });
    }

    return res.json({
      success: true,
      data: {
        events,
        filterOptions: {
          projects:  projectsForFilter,
          assignees: assigneesForFilter,
          priorities: ['low', 'medium', 'high', 'urgent'],
          statuses:   ['assigned', 'in_progress', 'submitted', 'revision_required', 'approved', 'on_hold', 'cancelled'],
        },
      },
    });
  } catch (err) {
    console.error('[Calendar] getCalendarEvents error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load calendar events.' });
  }
}

/* ══════════════════════════════════════════════════════════════════
   PATCH /api/calendar/events/:id/deadline
   Body: { deadline: 'YYYY-MM-DD', type: 'task'|'project' }
   Allowed: admin, manager, team_lead
   Logs the change in task_status_history (tasks) or notes (projects).
   ══════════════════════════════════════════════════════════════════ */
export async function updateEventDeadline(req, res) {
  const userId = posId(req.user?.userId);
  const role   = norm(req.user?.role);

  if (!['admin', 'manager', 'team_lead'].includes(role)) {
    return res.status(403).json({ success: false, message: 'Only admin, manager and team lead may change deadlines.' });
  }

  const { id }      = req.params;          // e.g. "task-15-22" or "project-3"
  const newDeadline = safeStr(req.body?.deadline, 12);
  const eventType   = safeStr(req.body?.type, 10);

  if (!newDeadline || !/^\d{4}-\d{2}-\d{2}$/.test(newDeadline)) {
    return res.status(400).json({ success: false, message: 'deadline must be YYYY-MM-DD.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (eventType === 'project') {
      const projectId = posId(id.replace('project-', ''));
      if (!projectId) throw new Error('Invalid project id');

      /* Permission check for manager */
      if (role === 'manager') {
        const [[proj]] = await conn.execute(
          `SELECT project_id FROM projects
           WHERE project_id = ?
             AND (manager_id = ? OR EXISTS (
               SELECT 1 FROM project_assignments pa
               WHERE pa.project_id = projects.project_id
                 AND pa.user_id = ? AND pa.assignment_role = 'manager' AND pa.status = 'active'
             ))
           LIMIT 1`,
          [projectId, userId, userId]
        );
        if (!proj) return res.status(403).json({ success: false, message: 'You do not have access to this project.' });
      }

      const [[old]] = await conn.execute('SELECT deadline FROM projects WHERE project_id = ? LIMIT 1', [projectId]);
      await conn.execute('UPDATE projects SET deadline = ? WHERE project_id = ?', [newDeadline, projectId]);

      /* Log to task_status_history (repurposed for project too via remarks) */
      await conn.execute(
        `INSERT INTO task_status_history (task_id, changed_by, old_status, new_status, remarks, changed_at)
         SELECT t.task_id, ?, ?, ?, ?, NOW()
         FROM tasks t WHERE t.project_id = ? LIMIT 1`,
        [userId,
          `project_deadline:${isoDate(old?.deadline) || 'none'}`,
          `project_deadline:${newDeadline}`,
          JSON.stringify({ action: 'deadline_change', projectId, oldDeadline: isoDate(old?.deadline), newDeadline }),
          projectId]
      );

      await conn.commit();
      return res.json({ success: true, message: 'Project deadline updated.' });
    }

    /* ── Task deadline update ──────────────────────────────── */
    // id format: "task-{taskId}-{assignmentId}"
    const parts  = id.split('-');
    const taskId = posId(parts[1]);
    if (!taskId) throw new Error('Invalid task id');

    /* Permission: admin can always; manager/team_lead must have access */
    if (role !== 'admin') {
      const [[task]] = await conn.execute(
        `SELECT t.task_id, p.manager_id, p.project_id,
                ta.employee_id, emp.reports_to,
                tm.team_lead_id
         FROM tasks t
         JOIN projects p ON p.project_id = t.project_id
         LEFT JOIN task_assignments ta ON ta.task_id = t.task_id
         LEFT JOIN users emp ON emp.user_id = ta.employee_id
         LEFT JOIN teams tm  ON tm.team_id  = emp.team_id
         WHERE t.task_id = ?
         LIMIT 1`,
        [taskId]
      );
      if (!task) return res.status(404).json({ success: false, message: 'Task not found.' });

      let allowed = false;
      if (role === 'manager') {
        allowed = Number(task.manager_id) === userId;
        if (!allowed) {
          const [[pa]] = await conn.execute(
            `SELECT 1 FROM project_assignments WHERE project_id = ? AND user_id = ?
             AND assignment_role = 'manager' AND status = 'active' LIMIT 1`,
            [task.project_id, userId]
          );
          allowed = !!pa;
        }
      } else if (role === 'team_lead') {
        allowed = Number(task.reports_to) === userId || Number(task.team_lead_id) === userId;
        if (!allowed) {
          const [[pa]] = await conn.execute(
            `SELECT 1 FROM project_assignments WHERE project_id = ? AND user_id = ?
             AND assignment_role = 'team_lead' AND status = 'active' LIMIT 1`,
            [task.project_id, userId]
          );
          allowed = !!pa;
        }
      }
      if (!allowed) return res.status(403).json({ success: false, message: 'You do not have access to this task.' });
    }

    const [[oldTask]] = await conn.execute('SELECT deadline, task_title FROM tasks WHERE task_id = ? LIMIT 1', [taskId]);
    const oldDeadline = isoDate(oldTask?.deadline);
    await conn.execute('UPDATE tasks SET deadline = ? WHERE task_id = ?', [newDeadline, taskId]);

    /* Log the change */
    await conn.execute(
      `INSERT INTO task_status_history (task_id, changed_by, old_status, new_status, remarks, changed_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [taskId, userId,
        `deadline:${oldDeadline || 'none'}`,
        `deadline:${newDeadline}`,
        JSON.stringify({ action: 'deadline_change', taskId, oldDeadline, newDeadline })]
    );

    /* Notify assignees */
    const [assignments] = await conn.execute(
      `SELECT ta.employee_id FROM task_assignments ta WHERE ta.task_id = ? AND ta.status NOT IN ('approved','cancelled')`,
      [taskId]
    );
    for (const { employee_id } of assignments) {
      await conn.execute(
        `INSERT INTO notifications (user_id, task_assignment_id, event_type, event_date, title, message)
         SELECT ?, ta.task_assignment_id, 'deadline_changed', CURDATE(),
                'Deadline updated',
                CONCAT('The deadline for "', ?, '" was moved to ', ?)
         FROM task_assignments ta WHERE ta.task_id = ? AND ta.employee_id = ?
         ON DUPLICATE KEY UPDATE message = VALUES(message), read_at = NULL`,
        [employee_id, oldTask?.task_title || 'Task', newDeadline, taskId, employee_id]
      );
    }

    await conn.commit();
    return res.json({ success: true, message: 'Task deadline updated.' });
  } catch (err) {
    await conn.rollback();
    console.error('[Calendar] updateEventDeadline error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update deadline.' });
  } finally {
    conn.release();
  }
}

/* ── filter helper queries ──────────────────────────────────────── */
async function getFilterProjects(userId, role) {
  const where  = [];
  const params = [];
  if (role === 'manager') {
    where.push(`(p.manager_id = ? OR EXISTS (
      SELECT 1 FROM project_assignments pa
      WHERE pa.project_id = p.project_id AND pa.user_id = ? AND pa.status = 'active'
    ))`);
    params.push(userId, userId);
  } else if (role === 'team_lead') {
    where.push(`EXISTS (
      SELECT 1 FROM project_assignments pa
      WHERE pa.project_id = p.project_id AND pa.user_id = ? AND pa.status = 'active'
    )`);
    params.push(userId);
  } else if (role === 'employee') {
    where.push(`EXISTS (
      SELECT 1 FROM task_assignments ta JOIN tasks t ON t.task_id = ta.task_id
      WHERE t.project_id = p.project_id AND ta.employee_id = ?
    )`);
    params.push(userId);
  }
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT p.project_id AS id, p.project_name AS name FROM projects p ${whereClause} ORDER BY p.project_name`,
    params
  );
  return rows;
}

async function getFilterAssignees(userId, role) {
  if (role === 'admin') {
    const [rows] = await pool.execute(
      `SELECT u.user_id AS id, TRIM(CONCAT(u.first_name,' ',COALESCE(u.last_name,''))) AS name
       FROM users u WHERE u.status = 'active' ORDER BY u.first_name`
    );
    return rows;
  }
  if (role === 'manager') {
    const [rows] = await pool.execute(
      `SELECT DISTINCT u.user_id AS id, TRIM(CONCAT(u.first_name,' ',COALESCE(u.last_name,''))) AS name
       FROM users u
       JOIN task_assignments ta ON ta.employee_id = u.user_id
       JOIN tasks t ON t.task_id = ta.task_id
       JOIN projects p ON p.project_id = t.project_id
       WHERE (p.manager_id = ? OR EXISTS (
         SELECT 1 FROM project_assignments pa
         WHERE pa.project_id = p.project_id AND pa.user_id = ?
           AND pa.assignment_role = 'manager' AND pa.status = 'active'
       ))
       ORDER BY u.first_name`,
      [userId, userId]
    );
    return rows;
  }
  if (role === 'team_lead') {
    const [rows] = await pool.execute(
      `SELECT DISTINCT u.user_id AS id, TRIM(CONCAT(u.first_name,' ',COALESCE(u.last_name,''))) AS name
       FROM users u
       LEFT JOIN teams tm ON tm.team_id = u.team_id
       WHERE u.reports_to = ? OR tm.team_lead_id = ?
       ORDER BY u.first_name`,
      [userId, userId]
    );
    return rows;
  }
  return [];
}
