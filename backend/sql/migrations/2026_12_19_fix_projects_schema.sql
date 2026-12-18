-- ═══════════════════════════════════════════════════════════════
-- Migration: Fix projects table + seed demo data
-- Run in HeidiSQL against it_workflow_db
-- Safe to re-run
-- ═══════════════════════════════════════════════════════════════

USE it_workflow_db;

-- 1. Add team_id to projects (safe if already exists)
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS team_id INT(11) NULL DEFAULT NULL AFTER manager_id;

-- 2. Fix status ENUM on projects to include 'in_progress'
--    (MariaDB supports modifying ENUM safely)
ALTER TABLE projects
  MODIFY COLUMN status
    ENUM('planning','active','in_progress','on_hold','completed','cancelled')
    NULL DEFAULT 'planning';

-- 3. Fix task_assignments — allow assigned_by to be NULL
ALTER TABLE task_assignments
  MODIFY COLUMN assigned_by INT(11) NULL DEFAULT NULL;

-- 4. Add missing teams (if table is empty or needs more)
INSERT INTO teams
  (team_id, team_name, team_code, department_id, manager_id, team_lead_id, status)
SELECT * FROM (
  SELECT 1 AS team_id, 'Backend Squad'  AS team_name, 'BE-01' AS team_code,
         NULL AS department_id, 1002 AS manager_id, NULL AS team_lead_id, 'active' AS status
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM teams WHERE team_id = 1);

INSERT INTO teams
  (team_id, team_name, team_code, department_id, manager_id, team_lead_id, status)
SELECT * FROM (
  SELECT 2 AS team_id, 'Frontend Squad' AS team_name, 'FE-01' AS team_code,
         NULL AS department_id, 1002 AS manager_id, NULL AS team_lead_id, 'active' AS status
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM teams WHERE team_id = 2);

INSERT INTO teams
  (team_id, team_name, team_code, department_id, manager_id, team_lead_id, status)
SELECT * FROM (
  SELECT 3 AS team_id, 'Infra Core' AS team_name, 'IN-01' AS team_code,
         NULL AS department_id, 1005 AS manager_id, NULL AS team_lead_id, 'active' AS status
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM teams WHERE team_id = 3);

-- 5. Add demo projects for each manager (skip if project_code already used)
INSERT INTO projects
  (project_name, project_code, description, manager_id, team_id, status, start_date, deadline)
SELECT 'CRM Phase 2', 'PRJ-DEMO-01',
       'Customer relationship management system upgrade',
       1002, 1, 'in_progress', '2025-01-15', '2025-08-30'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE project_code = 'PRJ-DEMO-01');

INSERT INTO projects
  (project_name, project_code, description, manager_id, team_id, status, start_date, deadline)
SELECT 'Mobile App Redesign', 'PRJ-DEMO-02',
       'Complete UI overhaul for the mobile platform',
       1002, 2, 'in_progress', '2025-02-01', '2025-09-15'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE project_code = 'PRJ-DEMO-02');

INSERT INTO projects
  (project_name, project_code, description, manager_id, team_id, status, start_date, deadline)
SELECT 'Infra Automation', 'PRJ-DEMO-03',
       'DevOps and cloud infrastructure automation',
       1005, 3, 'planning', '2025-04-01', '2025-10-01'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE project_code = 'PRJ-DEMO-03');

INSERT INTO projects
  (project_name, project_code, description, manager_id, team_id, status, start_date, deadline)
SELECT 'HR Onboarding Portal', 'PRJ-DEMO-04',
       'Internal HR portal for employee onboarding',
       1002, 1, 'completed', '2024-10-01', '2025-05-30'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE project_code = 'PRJ-DEMO-04');

-- 6. Assign managers in project_assignments for all projects
INSERT IGNORE INTO project_assignments
  (project_id, user_id, assigned_by, assignment_role, status)
SELECT p.project_id, p.manager_id, 1001, 'manager', 'active'
FROM projects p
WHERE p.manager_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM project_assignments pa
    WHERE pa.project_id = p.project_id
      AND pa.user_id = p.manager_id
      AND pa.assignment_role = 'manager'
  );

-- 7. Add demo tasks if tasks table is empty
INSERT INTO tasks
  (project_id, task_title, description, created_by, priority, status, deadline, sla_duration_hours)
SELECT
  p.project_id,
  'Initial project setup',
  'Configure repositories, environments and CI/CD pipelines',
  p.manager_id,
  'high',
  'in_progress',
  DATE_ADD(CURDATE(), INTERVAL 14 DAY),
  24
FROM projects p
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE project_id = p.project_id)
LIMIT 5;

-- Done
SELECT 'Migration 2026_12_19 complete' AS result;
