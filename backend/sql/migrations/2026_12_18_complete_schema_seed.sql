-- ═══════════════════════════════════════════════════════════════════
-- IT Workflow Management — Complete Schema + Seed Migration
-- Run ONCE in HeidiSQL against it_workflow_db
-- Safe to re-run (uses IF NOT EXISTS / ON DUPLICATE KEY UPDATE)
-- ═══════════════════════════════════════════════════════════════════

USE it_workflow_db;

-- ── 1. Extend departments (add status column if not present) ───────
ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS status ENUM('active','inactive')
    NOT NULL DEFAULT 'active'
  AFTER department_name;

-- ── 2. Extend users (add team_id if missing) ──────────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS team_id INT(11) NULL DEFAULT NULL
  AFTER department_id;

-- ── 3. Teams table ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS teams (
  team_id       INT(11)      NOT NULL AUTO_INCREMENT,
  team_name     VARCHAR(100) NOT NULL,
  team_code     VARCHAR(50)  NULL DEFAULT NULL,
  department_id INT(11)      NULL DEFAULT NULL,
  manager_id    INT(11)      NULL DEFAULT NULL,
  team_lead_id  INT(11)      NULL DEFAULT NULL,
  description   TEXT         NULL DEFAULT NULL,
  status        ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (team_id),
  UNIQUE KEY uq_teams_code (team_code),
  KEY idx_teams_dept    (department_id),
  KEY idx_teams_manager (manager_id),
  KEY idx_teams_lead    (team_lead_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 4. Projects table ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
  project_id   INT(11)      NOT NULL AUTO_INCREMENT,
  project_name VARCHAR(200) NOT NULL,
  project_code VARCHAR(50)  NULL DEFAULT NULL,
  description  TEXT         NULL DEFAULT NULL,
  manager_id   INT(11)      NULL DEFAULT NULL,
  team_id      INT(11)      NULL DEFAULT NULL,
  status       ENUM('planning','in_progress','completed','on_hold','cancelled')
               NOT NULL DEFAULT 'planning',
  start_date   DATE         NULL DEFAULT NULL,
  deadline     DATE         NULL DEFAULT NULL,
  created_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP
               ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id),
  UNIQUE KEY uq_projects_code (project_code),
  KEY idx_projects_manager (manager_id),
  KEY idx_projects_team    (team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 5. Project assignments table ──────────────────────────────────
CREATE TABLE IF NOT EXISTS project_assignments (
  project_assignment_id INT(11)   NOT NULL AUTO_INCREMENT,
  project_id   INT(11)   NOT NULL,
  user_id      INT(11)   NOT NULL,
  assigned_by  INT(11)   NULL DEFAULT NULL,
  assignment_role ENUM('manager','team_lead','employee')
               NOT NULL DEFAULT 'employee',
  status       ENUM('active','removed') NOT NULL DEFAULT 'active',
  assigned_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_assignment_id),
  UNIQUE KEY uq_proj_user (project_id, user_id),
  KEY idx_pa_project (project_id),
  KEY idx_pa_user    (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 6. Tasks table ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  task_id      INT(11)      NOT NULL AUTO_INCREMENT,
  project_id   INT(11)      NULL DEFAULT NULL,
  task_title   VARCHAR(200) NOT NULL,
  description  TEXT         NULL DEFAULT NULL,
  created_by   INT(11)      NULL DEFAULT NULL,
  priority     ENUM('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
  status       ENUM('assigned','in_progress','submitted',
               'revision_required','approved','on_hold','cancelled')
               NOT NULL DEFAULT 'assigned',
  deadline     DATE         NULL DEFAULT NULL,
  sla_duration_hours SMALLINT UNSIGNED NULL DEFAULT NULL,
  created_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP
               ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id),
  KEY idx_tasks_project    (project_id),
  KEY idx_tasks_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 7. Task assignments table ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS task_assignments (
  task_assignment_id INT(11) NOT NULL AUTO_INCREMENT,
  task_id      INT(11)  NOT NULL,
  employee_id  INT(11)  NOT NULL,
  assigned_by  INT(11)  NULL DEFAULT NULL,
  status       ENUM('assigned','in_progress','submitted',
               'revision_required','approved','on_hold','cancelled')
               NOT NULL DEFAULT 'assigned',
  sla_due_at   DATETIME NULL DEFAULT NULL,
  submitted_at DATETIME NULL DEFAULT NULL,
  completed_at DATETIME NULL DEFAULT NULL,
  created_at   TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_assignment_id),
  KEY idx_ta_task     (task_id),
  KEY idx_ta_employee (employee_id),
  KEY idx_ta_sla      (sla_due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 8. Task reviews table ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS task_reviews (
  task_review_id  INT(11) NOT NULL AUTO_INCREMENT,
  task_id         INT(11) NOT NULL,
  assignment_id   INT(11) NOT NULL,
  reviewer_id     INT(11) NULL DEFAULT NULL,
  review_status   ENUM('approved','revision_required') NOT NULL,
  quality_rating  TINYINT(1) NULL DEFAULT NULL,
  comments        TEXT NULL DEFAULT NULL,
  created_at      TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_review_id),
  KEY idx_tr_task       (task_id),
  KEY idx_tr_assignment (assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 9. Task status history table ──────────────────────────────────
CREATE TABLE IF NOT EXISTS task_status_history (
  task_status_history_id INT(11) NOT NULL AUTO_INCREMENT,
  task_id      INT(11)  NOT NULL,
  assignment_id INT(11) NULL DEFAULT NULL,
  changed_by   INT(11)  NULL DEFAULT NULL,
  old_status   VARCHAR(50) NULL DEFAULT NULL,
  new_status   VARCHAR(50) NOT NULL,
  remarks      TEXT     NULL DEFAULT NULL,
  changed_at   TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_status_history_id),
  KEY idx_tsh_task (task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 10. Notifications table ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  notification_id    INT(11) NOT NULL AUTO_INCREMENT,
  user_id            INT(11) NOT NULL,
  task_assignment_id INT(11) NOT NULL,
  event_type         VARCHAR(48) NOT NULL,
  event_date         DATE        NOT NULL,
  title              VARCHAR(180) NOT NULL,
  message            VARCHAR(1000) NOT NULL,
  read_at            DATETIME NULL DEFAULT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  UNIQUE KEY uq_notifications_event_user
    (user_id, task_assignment_id, event_type, event_date),
  KEY idx_notifications_user_created (user_id, created_at),
  CONSTRAINT fk_notif_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE RESTRICT ON DELETE CASCADE,
  CONSTRAINT fk_notif_assignment
    FOREIGN KEY (task_assignment_id) REFERENCES task_assignments (task_assignment_id)
    ON UPDATE RESTRICT ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ══════════════════════════════════════════════════════════════════
-- SEED DATA
-- All passwords = "Password@123"
-- bcrypt hash (rounds=12):
-- ══════════════════════════════════════════════════════════════════

SET @pw = '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiGAjGh9W6qOsVl9Mx2BZeHj3Lkm';

-- ── Departments ───────────────────────────────────────────────────
INSERT INTO departments (department_id, department_name, status) VALUES
  (1, 'Engineering',       'active'),
  (2, 'Product',           'active'),
  (3, 'Infrastructure',    'active'),
  (4, 'Data & Analytics',  'active'),
  (5, 'Quality Assurance', 'active'),
  (6, 'Human Resources',   'active')
ON DUPLICATE KEY UPDATE
  department_name = VALUES(department_name),
  status          = VALUES(status);

-- ── Users ─────────────────────────────────────────────────────────
INSERT INTO users
  (user_id, role_id, department_id, first_name, last_name,
   employee_code, email, password_hash, phone, joining_date, status)
VALUES
-- Admin (role_id=1)
  (1001, 1, 1, 'Arjun',   'Sharma',    'ADM001', 'arjun.sharma@itflow.in',    @pw, '+91 98765 10001', '2022-01-10', 'active'),
-- Managers (role_id=2)
  (1002, 2, 1, 'Priya',   'Patel',     'MGR001', 'priya.patel@itflow.in',     @pw, '+91 98765 10002', '2022-03-15', 'active'),
  (1003, 2, 2, 'Rahul',   'Verma',     'MGR002', 'rahul.verma@itflow.in',     @pw, '+91 98765 10003', '2022-04-20', 'active'),
  (1004, 2, 3, 'Anjali',  'Singh',     'MGR003', 'anjali.singh@itflow.in',    @pw, '+91 98765 10004', '2022-05-01', 'active'),
  (1005, 2, 4, 'Deepak',  'Nair',      'MGR004', 'deepak.nair@itflow.in',     @pw, '+91 98765 10005', '2022-06-10', 'active'),
-- Team Leads (role_id=3)
  (1006, 3, 1, 'Suresh',  'Kumar',     'TL001',  'suresh.kumar@itflow.in',    @pw, '+91 98765 10006', '2022-07-01', 'active'),
  (1007, 3, 1, 'Meena',   'Reddy',     'TL002',  'meena.reddy@itflow.in',     @pw, '+91 98765 10007', '2022-07-15', 'active'),
  (1008, 3, 2, 'Kiran',   'Desai',     'TL003',  'kiran.desai@itflow.in',     @pw, '+91 98765 10008', '2022-08-01', 'active'),
  (1009, 3, 3, 'Nisha',   'Joshi',     'TL004',  'nisha.joshi@itflow.in',     @pw, '+91 98765 10009', '2022-08-20', 'active'),
  (1010, 3, 4, 'Arun',    'Mehta',     'TL005',  'arun.mehta@itflow.in',      @pw, '+91 98765 10010', '2022-09-01', 'active'),
-- Employees (role_id=4) — Engineering dept 1
  (1011, 4, 1, 'Pooja',   'Iyer',      'EMP001', 'pooja.iyer@itflow.in',      @pw, '+91 98765 10011', '2023-01-10', 'active'),
  (1012, 4, 1, 'Vikram',  'Ghosh',     'EMP002', 'vikram.ghosh@itflow.in',    @pw, '+91 98765 10012', '2023-01-20', 'active'),
  (1013, 4, 1, 'Sneha',   'Kapoor',    'EMP003', 'sneha.kapoor@itflow.in',    @pw, '+91 98765 10013', '2023-02-01', 'active'),
  (1014, 4, 1, 'Rohan',   'Bose',      'EMP004', 'rohan.bose@itflow.in',      @pw, '+91 98765 10014', '2023-02-10', 'active'),
  (1015, 4, 1, 'Tanvi',   'Pillai',    'EMP005', 'tanvi.pillai@itflow.in',    @pw, '+91 98765 10015', '2023-03-01', 'active'),
  (1016, 4, 1, 'Gaurav',  'Tiwari',    'EMP006', 'gaurav.tiwari@itflow.in',   @pw, '+91 98765 10016', '2023-03-15', 'inactive'),
-- Employees — Product dept 2
  (1017, 4, 2, 'Ritika',  'Sharma',    'EMP007', 'ritika.sharma@itflow.in',   @pw, '+91 98765 10017', '2023-01-05', 'active'),
  (1018, 4, 2, 'Nikhil',  'Rao',       'EMP008', 'nikhil.rao@itflow.in',      @pw, '+91 98765 10018', '2023-02-20', 'active'),
  (1019, 4, 2, 'Divya',   'Menon',     'EMP009', 'divya.menon@itflow.in',     @pw, '+91 98765 10019', '2023-03-10', 'active'),
-- Employees — Infrastructure dept 3
  (1020, 4, 3, 'Saurabh', 'Pandey',    'EMP010', 'saurabh.pandey@itflow.in',  @pw, '+91 98765 10020', '2023-01-25', 'active'),
  (1021, 4, 3, 'Kavita',  'Shah',      'EMP011', 'kavita.shah@itflow.in',     @pw, '+91 98765 10021', '2023-02-15', 'active'),
-- Employees — Data & Analytics dept 4
  (1022, 4, 4, 'Amit',    'Kulkarni',  'EMP012', 'amit.kulkarni@itflow.in',   @pw, '+91 98765 10022', '2023-01-30', 'active'),
  (1023, 4, 4, 'Swati',   'Deshpande', 'EMP013', 'swati.deshpande@itflow.in', @pw, '+91 98765 10023', '2023-03-05', 'active'),
-- Employees — QA dept 5
  (1024, 4, 5, 'Rajeev',  'Pillai',    'EMP014', 'rajeev.pillai@itflow.in',   @pw, '+91 98765 10024', '2023-04-01', 'active'),
  (1025, 4, 5, 'Lakshmi', 'Nair',      'EMP015', 'lakshmi.nair@itflow.in',    @pw, '+91 98765 10025', '2023-04-10', 'active')
ON DUPLICATE KEY UPDATE
  first_name   = VALUES(first_name),
  last_name    = VALUES(last_name),
  email        = VALUES(email),
  phone        = VALUES(phone),
  joining_date = VALUES(joining_date),
  status       = VALUES(status);

-- ── Teams ─────────────────────────────────────────────────────────
INSERT INTO teams
  (team_id, team_name, team_code, department_id, manager_id, team_lead_id, status)
VALUES
  (1, 'Backend Squad',   'BE-01', 1, 1002, 1006, 'active'),
  (2, 'Frontend Squad',  'FE-01', 1, 1002, 1007, 'active'),
  (3, 'Product Alpha',   'PR-01', 2, 1003, 1008, 'active'),
  (4, 'Infra Core',      'IN-01', 3, 1004, 1009, 'active'),
  (5, 'Data Insights',   'DA-01', 4, 1005, 1010, 'active')
ON DUPLICATE KEY UPDATE
  team_name    = VALUES(team_name),
  manager_id   = VALUES(manager_id),
  team_lead_id = VALUES(team_lead_id),
  status       = VALUES(status);

-- ── Assign team_id on users ───────────────────────────────────────
UPDATE users SET team_id = 1 WHERE user_id IN (1006, 1011, 1012, 1013);
UPDATE users SET team_id = 2 WHERE user_id IN (1007, 1014, 1015, 1016);
UPDATE users SET team_id = 3 WHERE user_id IN (1008, 1017, 1018, 1019);
UPDATE users SET team_id = 4 WHERE user_id IN (1009, 1020, 1021);
UPDATE users SET team_id = 5 WHERE user_id IN (1010, 1022, 1023);

-- ── reports_to (employees report to their team lead) ─────────────
UPDATE users SET reports_to = 1006 WHERE user_id IN (1011, 1012, 1013);
UPDATE users SET reports_to = 1007 WHERE user_id IN (1014, 1015, 1016);
UPDATE users SET reports_to = 1008 WHERE user_id IN (1017, 1018, 1019);
UPDATE users SET reports_to = 1009 WHERE user_id IN (1020, 1021);
UPDATE users SET reports_to = 1010 WHERE user_id IN (1022, 1023);
UPDATE users SET reports_to = 1024 WHERE user_id IN (1025);

-- ── Projects ──────────────────────────────────────────────────────
INSERT INTO projects
  (project_id, project_name, project_code, description,
   manager_id, team_id, status, start_date, deadline)
VALUES
  (1, 'CRM Phase 2',          'PRJ-001', 'Customer relationship management system upgrade', 1002, 1, 'in_progress', '2025-01-15', '2025-08-30'),
  (2, 'Mobile App Redesign',  'PRJ-002', 'Complete UI overhaul for the mobile platform',   1002, 2, 'in_progress', '2025-02-01', '2025-09-15'),
  (3, 'Product Analytics v3', 'PRJ-003', 'Advanced analytics and reporting dashboard',     1003, 3, 'in_progress', '2025-01-20', '2025-07-31'),
  (4, 'Infra Automation',     'PRJ-004', 'DevOps and cloud infrastructure automation',     1004, 4, 'planning',    '2025-04-01', '2025-10-01'),
  (5, 'Data Pipeline v3',     'PRJ-005', 'Real-time data ingestion and processing',        1005, 5, 'in_progress', '2025-02-15', '2025-07-20'),
  (6, 'HR Onboarding Portal', 'PRJ-006', 'Internal HR portal for employee onboarding',     1003, 3, 'completed',   '2024-10-01', '2025-05-30'),
  (7, 'Security Audit 2025',  'PRJ-007', 'Annual security audit and penetration testing',  1004, 4, 'in_progress', '2025-03-01', '2025-08-05'),
  (8, 'Legacy API Migration', 'PRJ-008', 'Migrate REST endpoints to GraphQL',              1002, 1, 'on_hold',     '2025-01-10', '2025-09-01')
ON DUPLICATE KEY UPDATE
  project_name = VALUES(project_name),
  status       = VALUES(status),
  deadline     = VALUES(deadline),
  manager_id   = VALUES(manager_id),
  team_id      = VALUES(team_id);

-- ── Project assignments ───────────────────────────────────────────
INSERT INTO project_assignments
  (project_id, user_id, assigned_by, assignment_role, status)
VALUES
  (1, 1002, 1001, 'manager',   'active'),
  (1, 1006, 1002, 'team_lead', 'active'),
  (1, 1011, 1006, 'employee',  'active'),
  (1, 1012, 1006, 'employee',  'active'),
  (2, 1002, 1001, 'manager',   'active'),
  (2, 1007, 1002, 'team_lead', 'active'),
  (2, 1014, 1007, 'employee',  'active'),
  (2, 1015, 1007, 'employee',  'active'),
  (3, 1003, 1001, 'manager',   'active'),
  (3, 1008, 1003, 'team_lead', 'active'),
  (3, 1017, 1008, 'employee',  'active'),
  (4, 1004, 1001, 'manager',   'active'),
  (4, 1009, 1004, 'team_lead', 'active'),
  (4, 1020, 1009, 'employee',  'active'),
  (5, 1005, 1001, 'manager',   'active'),
  (5, 1010, 1005, 'team_lead', 'active'),
  (5, 1022, 1010, 'employee',  'active'),
  (6, 1003, 1001, 'manager',   'active'),
  (7, 1004, 1001, 'manager',   'active'),
  (8, 1002, 1001, 'manager',   'active')
ON DUPLICATE KEY UPDATE
  assignment_role = VALUES(assignment_role),
  status          = VALUES(status);

-- ── Tasks ─────────────────────────────────────────────────────────
INSERT INTO tasks
  (task_id, project_id, task_title, description, created_by,
   priority, status, deadline, sla_duration_hours)
VALUES
  -- CRM Phase 2 (project 1)
  (1,  1, 'Design CRM database schema',      'Create normalized ERD and schema for CRM module',      1006, 'high',   'approved',          '2025-02-28', 16),
  (2,  1, 'Build REST API endpoints',        'Create CRUD endpoints for CRM entities',               1006, 'high',   'approved',          '2025-03-31', 24),
  (3,  1, 'Implement JWT auth flow',         'Secure CRM with JWT authentication',                   1006, 'urgent', 'in_progress',       '2025-07-15', 12),
  (4,  1, 'Write integration tests',         'Full test coverage for all API endpoints',             1006, 'medium', 'assigned',          '2025-07-25', 20),
  -- Mobile App Redesign (project 2)
  (5,  2, 'UI component library setup',      'Build reusable React Native component library',        1007, 'high',   'in_progress',       '2025-07-18', 20),
  (6,  2, 'Home screen redesign',            'Redesign home screen with new design system',          1007, 'high',   'submitted',         '2025-07-10', 16),
  (7,  2, 'Push notification integration',   'Implement FCM push notifications',                     1007, 'medium', 'assigned',          '2025-08-01', 12),
  -- Product Analytics v3 (project 3)
  (8,  3, 'Analytics dashboard wireframes',  'Create wireframes for new analytics views',            1008, 'medium', 'approved',          '2025-03-15', 10),
  (9,  3, 'User funnel tracking',            'Implement user journey funnel analytics',              1008, 'high',   'revision_required', '2025-07-20', 18),
  -- Infra Automation (project 4)
  (10, 4, 'CI/CD pipeline setup',            'Configure GitHub Actions CI/CD workflows',             1009, 'high',   'in_progress',       '2025-07-30', 24),
  (11, 4, 'Docker containerisation',         'Dockerise all backend services',                       1009, 'urgent', 'assigned',          '2025-08-15', 20),
  -- Data Pipeline v3 (project 5)
  (12, 5, 'Kafka consumer setup',            'Implement Kafka consumers for data ingestion',         1010, 'urgent', 'in_progress',       '2025-07-05', 16),
  (13, 5, 'Data lake schema design',         'Design Parquet schema for data lake storage',          1010, 'high',   'approved',          '2025-06-30', 12),
  (14, 5, 'Real-time streaming dashboard',   'Build live metrics streaming dashboard',               1010, 'medium', 'submitted',         '2025-07-20', 20),
  -- Security Audit (project 7)
  (15, 7, 'Penetration test report',         'Conduct pen test and compile audit findings',          1009, 'urgent', 'submitted',         '2025-07-08', 24),
  (16, 7, 'Patch critical vulnerabilities',  'Fix all critical CVEs identified in audit',            1009, 'urgent', 'assigned',          '2025-07-31', 16)
ON DUPLICATE KEY UPDATE
  task_title          = VALUES(task_title),
  status              = VALUES(status),
  priority            = VALUES(priority),
  deadline            = VALUES(deadline),
  sla_duration_hours  = VALUES(sla_duration_hours);

-- ── Task assignments ──────────────────────────────────────────────
INSERT INTO task_assignments
  (task_id, employee_id, assigned_by, status, completed_at)
VALUES
  (1,  1011, 1006, 'approved',          '2025-03-01 10:00:00'),
  (2,  1012, 1006, 'approved',          '2025-04-05 11:00:00'),
  (3,  1011, 1006, 'in_progress',       NULL),
  (4,  1013, 1006, 'assigned',          NULL),
  (5,  1014, 1007, 'in_progress',       NULL),
  (6,  1015, 1007, 'submitted',         NULL),
  (7,  1014, 1007, 'assigned',          NULL),
  (8,  1017, 1008, 'approved',          '2025-03-20 09:00:00'),
  (9,  1018, 1008, 'revision_required', NULL),
  (10, 1020, 1009, 'in_progress',       NULL),
  (11, 1021, 1009, 'assigned',          NULL),
  (12, 1022, 1010, 'in_progress',       NULL),
  (13, 1022, 1010, 'approved',          '2025-07-02 14:00:00'),
  (14, 1023, 1010, 'submitted',         NULL),
  (15, 1020, 1009, 'submitted',         NULL),
  (16, 1021, 1009, 'assigned',          NULL)
ON DUPLICATE KEY UPDATE
  status       = VALUES(status),
  completed_at = VALUES(completed_at);

-- ── Task reviews ──────────────────────────────────────────────────
INSERT INTO task_reviews
  (task_id, assignment_id, reviewer_id, review_status, quality_rating, comments)
VALUES
  (1,  1,  1006, 'approved', 5, 'Excellent schema design — well normalized.'),
  (2,  2,  1006, 'approved', 4, 'Solid implementation, minor refactor on error handling.'),
  (8,  8,  1008, 'approved', 5, 'Very clean wireframes, stakeholders approved them.'),
  (13, 13, 1010, 'approved', 4, 'Good schema, consider adding partition keys for scalability.')
ON DUPLICATE KEY UPDATE
  quality_rating = VALUES(quality_rating),
  comments       = VALUES(comments);

-- ── Task status history ───────────────────────────────────────────
INSERT INTO task_status_history
  (task_id, assignment_id, changed_by, old_status, new_status, remarks)
VALUES
  (1,  1,  1006, NULL,                'assigned',          'Task created and assigned'),
  (1,  1,  1011, 'assigned',          'in_progress',       'Started working'),
  (1,  1,  1011, 'in_progress',       'submitted',         'Completed and submitted for review'),
  (1,  1,  1006, 'submitted',         'approved',          'Excellent work. Approved.'),
  (2,  2,  1006, NULL,                'assigned',          'Task created and assigned'),
  (2,  2,  1012, 'assigned',          'in_progress',       'Work started'),
  (2,  2,  1012, 'in_progress',       'submitted',         'All endpoints implemented'),
  (2,  2,  1006, 'submitted',         'approved',          'Good work. Minor cleanup needed but approved.'),
  (8,  8,  1008, NULL,                'assigned',          'Task created'),
  (8,  8,  1017, 'assigned',          'in_progress',       'Wireframes in progress'),
  (8,  8,  1017, 'in_progress',       'submitted',         'All wireframes completed'),
  (8,  8,  1008, 'submitted',         'approved',          'Stakeholders approved the wireframes.'),
  (9,  9,  1008, NULL,                'assigned',          'Task created'),
  (9,  9,  1018, 'assigned',          'in_progress',       'Started implementation'),
  (9,  9,  1018, 'in_progress',       'submitted',         'First version submitted'),
  (9,  9,  1008, 'submitted',         'revision_required', 'Funnel data is not accurate. Please fix and resubmit.')
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

-- ══════════════════════════════════════════════════════════════════
-- DONE — All tables created and seeded.
-- Login credentials for all users: Password@123
-- ══════════════════════════════════════════════════════════════════
