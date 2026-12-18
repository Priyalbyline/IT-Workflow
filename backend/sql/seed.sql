-- ═══════════════════════════════════════════════════════════════
-- IT Workflow Management — Complete Seed Data
-- Run this ONCE against it_workflow_db in HeidiSQL
-- ═══════════════════════════════════════════════════════════════

USE it_workflow_db;

-- ── Extend departments table (add status column if missing) ──────
ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS status ENUM('active','inactive') NOT NULL DEFAULT 'active';

-- ── Extend users table (add team_id if missing) ──────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS team_id INT(11) NULL DEFAULT NULL;

-- ── Create teams table ───────────────────────────────────────────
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
    KEY idx_teams_dept (department_id),
    KEY idx_teams_manager (manager_id),
    KEY idx_teams_lead (team_lead_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create projects table ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
    project_id   INT(11)      NOT NULL AUTO_INCREMENT,
    project_name VARCHAR(200) NOT NULL,
    project_code VARCHAR(50)  NULL DEFAULT NULL,
    description  TEXT         NULL DEFAULT NULL,
    manager_id   INT(11)      NULL DEFAULT NULL,
    team_id      INT(11)      NULL DEFAULT NULL,
    status       ENUM('planning','in_progress','completed','on_hold','cancelled') NOT NULL DEFAULT 'planning',
    start_date   DATE         NULL DEFAULT NULL,
    deadline     DATE         NULL DEFAULT NULL,
    created_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (project_id),
    UNIQUE KEY uq_projects_code (project_code),
    KEY idx_projects_manager (manager_id),
    KEY idx_projects_team (team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create project_assignments table ─────────────────────────────
CREATE TABLE IF NOT EXISTS project_assignments (
    project_assignment_id INT(11) NOT NULL AUTO_INCREMENT,
    project_id   INT(11)     NOT NULL,
    user_id      INT(11)     NOT NULL,
    assigned_by  INT(11)     NULL DEFAULT NULL,
    assignment_role ENUM('manager','team_lead','employee') NOT NULL DEFAULT 'employee',
    status       ENUM('active','removed') NOT NULL DEFAULT 'active',
    assigned_at  TIMESTAMP   NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (project_assignment_id),
    UNIQUE KEY uq_proj_user (project_id, user_id),
    KEY idx_pa_project (project_id),
    KEY idx_pa_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create tasks table ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
    task_id      INT(11)      NOT NULL AUTO_INCREMENT,
    project_id   INT(11)      NULL DEFAULT NULL,
    task_title   VARCHAR(200) NOT NULL,
    description  TEXT         NULL DEFAULT NULL,
    created_by   INT(11)      NULL DEFAULT NULL,
    priority     ENUM('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
    status       ENUM('assigned','in_progress','submitted','revision_required','approved','on_hold','cancelled') NOT NULL DEFAULT 'assigned',
    start_date   DATE         NULL DEFAULT NULL,
    deadline     DATE         NULL DEFAULT NULL,
    sla_duration_hours SMALLINT UNSIGNED NULL DEFAULT NULL,
    created_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (task_id),
    KEY idx_tasks_project (project_id),
    KEY idx_tasks_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create task_assignments table ─────────────────────────────────
CREATE TABLE IF NOT EXISTS task_assignments (
    task_assignment_id INT(11) NOT NULL AUTO_INCREMENT,
    task_id      INT(11)  NOT NULL,
    employee_id  INT(11)  NOT NULL,
    assigned_by  INT(11)  NULL DEFAULT NULL,
    status       ENUM('assigned','in_progress','submitted','revision_required','approved','on_hold','cancelled') NOT NULL DEFAULT 'assigned',
    assigned_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    started_at   DATETIME NULL DEFAULT NULL,
    sla_due_at   DATETIME NULL DEFAULT NULL,
    submitted_at DATETIME NULL DEFAULT NULL,
    completed_at DATETIME NULL DEFAULT NULL,
    created_at   TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (task_assignment_id),
    KEY idx_ta_task (task_id),
    KEY idx_ta_employee (employee_id),
    KEY idx_task_assignments_sla_due_at (sla_due_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create in-app notifications table ────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT(11) NOT NULL AUTO_INCREMENT,
    user_id INT(11) NOT NULL,
    task_assignment_id INT(11) NOT NULL,
    event_type VARCHAR(48) NOT NULL,
    event_date DATE NOT NULL,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    read_at DATETIME NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id),
    UNIQUE KEY uq_notifications_event_user (user_id, task_assignment_id, event_type, event_date),
    KEY idx_notifications_user_created (user_id, created_at),
    CONSTRAINT fk_notifications_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON UPDATE RESTRICT ON DELETE CASCADE,
    CONSTRAINT fk_notifications_assignment
      FOREIGN KEY (task_assignment_id) REFERENCES task_assignments (task_assignment_id)
      ON UPDATE RESTRICT ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create task_reviews table ─────────────────────────────────────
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
    KEY idx_tr_task (task_id),
    KEY idx_tr_assignment (assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Create task_status_history table ──────────────────────────────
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

-- ════════════════════════════════════════════════════════════════
-- SEED DATA
-- ════════════════════════════════════════════════════════════════

-- ── Departments ──────────────────────────────────────────────────
INSERT INTO departments (department_id, department_name, status) VALUES
  (1, 'Engineering',       'active'),
  (2, 'Product',           'active'),
  (3, 'Infrastructure',    'active'),
  (4, 'Data & Analytics',  'active'),
  (5, 'Quality Assurance', 'active'),
  (6, 'Human Resources',   'active')
ON DUPLICATE KEY UPDATE department_name = VALUES(department_name), status = VALUES(status);

-- ── Users ────────────────────────────────────────────────────────
-- Passwords are all: "Password@123"  (bcrypt hash below)
-- Hash generated with rounds=12
SET @pw = '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiGAjGh9W6qOsVl9Mx2BZeHj3Lkm';

INSERT INTO users
  (user_id, role_id, department_id, first_name, last_name, employee_code, email, password_hash, phone, joining_date, status)
VALUES
-- Admin
  (1,  1, 1, 'Arjun',    'Sharma',  'ADM001', 'arjun.sharma@itflow.in',   @pw, '+91 98765 10001', '2022-01-10', 'active'),

-- Managers
  (2,  2, 1, 'Priya',    'Patel',   'MGR001', 'priya.patel@itflow.in',    @pw, '+91 98765 10002', '2022-03-15', 'active'),
  (3,  2, 2, 'Rahul',    'Verma',   'MGR002', 'rahul.verma@itflow.in',    @pw, '+91 98765 10003', '2022-04-20', 'active'),
  (4,  2, 3, 'Anjali',   'Singh',   'MGR003', 'anjali.singh@itflow.in',   @pw, '+91 98765 10004', '2022-05-01', 'active'),
  (5,  2, 4, 'Deepak',   'Nair',    'MGR004', 'deepak.nair@itflow.in',    @pw, '+91 98765 10005', '2022-06-10', 'active'),

-- Team Leads
  (6,  3, 1, 'Suresh',   'Kumar',   'TL001',  'suresh.kumar@itflow.in',   @pw, '+91 98765 10006', '2022-07-01', 'active'),
  (7,  3, 1, 'Meena',    'Reddy',   'TL002',  'meena.reddy@itflow.in',    @pw, '+91 98765 10007', '2022-07-15', 'active'),
  (8,  3, 2, 'Kiran',    'Desai',   'TL003',  'kiran.desai@itflow.in',    @pw, '+91 98765 10008', '2022-08-01', 'active'),
  (9,  3, 3, 'Nisha',    'Joshi',   'TL004',  'nisha.joshi@itflow.in',    @pw, '+91 98765 10009', '2022-08-20', 'active'),
  (10, 3, 4, 'Arun',     'Mehta',   'TL005',  'arun.mehta@itflow.in',     @pw, '+91 98765 10010', '2022-09-01', 'active'),

-- Employees — Engineering (dept 1)
  (11, 4, 1, 'Pooja',    'Iyer',    'EMP001', 'pooja.iyer@itflow.in',     @pw, '+91 98765 10011', '2023-01-10', 'active'),
  (12, 4, 1, 'Vikram',   'Ghosh',   'EMP002', 'vikram.ghosh@itflow.in',   @pw, '+91 98765 10012', '2023-01-20', 'active'),
  (13, 4, 1, 'Sneha',    'Kapoor',  'EMP003', 'sneha.kapoor@itflow.in',   @pw, '+91 98765 10013', '2023-02-01', 'active'),
  (14, 4, 1, 'Rohan',    'Bose',    'EMP004', 'rohan.bose@itflow.in',     @pw, '+91 98765 10014', '2023-02-10', 'active'),
  (15, 4, 1, 'Tanvi',    'Pillai',  'EMP005', 'tanvi.pillai@itflow.in',   @pw, '+91 98765 10015', '2023-03-01', 'active'),
  (16, 4, 1, 'Gaurav',   'Tiwari',  'EMP006', 'gaurav.tiwari@itflow.in',  @pw, '+91 98765 10016', '2023-03-15', 'inactive'),

-- Employees — Product (dept 2)
  (17, 4, 2, 'Ritika',   'Sharma',  'EMP007', 'ritika.sharma@itflow.in',  @pw, '+91 98765 10017', '2023-01-05', 'active'),
  (18, 4, 2, 'Nikhil',   'Rao',     'EMP008', 'nikhil.rao@itflow.in',     @pw, '+91 98765 10018', '2023-02-20', 'active'),
  (19, 4, 2, 'Divya',    'Menon',   'EMP009', 'divya.menon@itflow.in',    @pw, '+91 98765 10019', '2023-03-10', 'active'),

-- Employees — Infrastructure (dept 3)
  (20, 4, 3, 'Saurabh',  'Pandey',  'EMP010', 'saurabh.pandey@itflow.in', @pw, '+91 98765 10020', '2023-01-25', 'active'),
  (21, 4, 3, 'Kavita',   'Shah',    'EMP011', 'kavita.shah@itflow.in',    @pw, '+91 98765 10021', '2023-02-15', 'active'),

-- Employees — Data & Analytics (dept 4)
  (22, 4, 4, 'Amit',     'Kulkarni','EMP012', 'amit.kulkarni@itflow.in',  @pw, '+91 98765 10022', '2023-01-30', 'active'),
  (23, 4, 4, 'Swati',    'Deshpande','EMP013','swati.deshpande@itflow.in',@pw, '+91 98765 10023', '2023-03-05', 'active'),

-- QA dept 5
  (24, 4, 5, 'Rajeev',   'Pillai',  'EMP014', 'rajeev.pillai@itflow.in',  @pw, '+91 98765 10024', '2023-04-01', 'active'),
  (25, 4, 5, 'Lakshmi',  'Nair',    'EMP015', 'lakshmi.nair@itflow.in',   @pw, '+91 98765 10025', '2023-04-10', 'active')

ON DUPLICATE KEY UPDATE
  first_name    = VALUES(first_name),
  last_name     = VALUES(last_name),
  email         = VALUES(email),
  phone         = VALUES(phone),
  joining_date  = VALUES(joining_date),
  status        = VALUES(status);

-- ── Teams ─────────────────────────────────────────────────────────
INSERT INTO teams (team_id, team_name, team_code, department_id, manager_id, team_lead_id, status)
VALUES
  (1, 'Backend Squad',    'BE-01', 1, 2,  6,  'active'),
  (2, 'Frontend Squad',   'FE-01', 1, 2,  7,  'active'),
  (3, 'Product Alpha',    'PR-01', 2, 3,  8,  'active'),
  (4, 'Infra Core',       'IN-01', 3, 4,  9,  'active'),
  (5, 'Data Insights',    'DA-01', 4, 5,  10, 'active')
ON DUPLICATE KEY UPDATE
  team_name    = VALUES(team_name),
  team_code    = VALUES(team_code),
  manager_id   = VALUES(manager_id),
  team_lead_id = VALUES(team_lead_id),
  status       = VALUES(status);

-- ── Assign team_id on users ───────────────────────────────────────
UPDATE users SET team_id = 1 WHERE user_id IN (6, 11, 12, 13);
UPDATE users SET team_id = 2 WHERE user_id IN (7, 14, 15, 16);
UPDATE users SET team_id = 3 WHERE user_id IN (8, 17, 18, 19);
UPDATE users SET team_id = 4 WHERE user_id IN (9, 20, 21);
UPDATE users SET team_id = 5 WHERE user_id IN (10, 22, 23);

-- ── reports_to (employees report to their team lead) ─────────────
UPDATE users SET reports_to = 6  WHERE user_id IN (11, 12, 13);
UPDATE users SET reports_to = 7  WHERE user_id IN (14, 15, 16);
UPDATE users SET reports_to = 8  WHERE user_id IN (17, 18, 19);
UPDATE users SET reports_to = 9  WHERE user_id IN (20, 21);
UPDATE users SET reports_to = 10 WHERE user_id IN (22, 23);
UPDATE users SET reports_to = 24 WHERE user_id IN (25);

-- ── Projects ──────────────────────────────────────────────────────
INSERT INTO projects (project_id, project_name, project_code, description, manager_id, team_id, status, start_date, deadline)
VALUES
  (1, 'CRM Phase 2',           'PRJ-001', 'Customer relationship management upgrade',      2, 1, 'in_progress', '2025-01-15', '2025-08-30'),
  (2, 'Mobile App Redesign',   'PRJ-002', 'Complete UI overhaul for the mobile platform',  2, 2, 'in_progress', '2025-02-01', '2025-09-15'),
  (3, 'Product Analytics v3',  'PRJ-003', 'Advanced analytics and reporting dashboard',    3, 3, 'in_progress', '2025-01-20', '2025-07-31'),
  (4, 'Infra Automation',      'PRJ-004', 'DevOps and cloud infrastructure automation',    4, 4, 'planning',    '2025-04-01', '2025-10-01'),
  (5, 'Data Pipeline v3',      'PRJ-005', 'Real-time data ingestion and processing',       5, 5, 'in_progress', '2025-02-15', '2025-07-20'),
  (6, 'HR Onboarding Portal',  'PRJ-006', 'Internal HR portal for employee onboarding',    3, 3, 'completed',   '2024-10-01', '2025-05-30'),
  (7, 'Security Audit 2025',   'PRJ-007', 'Annual security audit and penetration testing', 4, 4, 'in_progress', '2025-03-01', '2025-08-05'),
  (8, 'Legacy API Migration',  'PRJ-008', 'Migrate REST endpoints to GraphQL',             2, 1, 'on_hold',     '2025-01-10', '2025-09-01')
ON DUPLICATE KEY UPDATE
  project_name = VALUES(project_name),
  status       = VALUES(status),
  deadline     = VALUES(deadline);

-- ── Project assignments ───────────────────────────────────────────
INSERT INTO project_assignments (project_id, user_id, assigned_by, assignment_role, status)
VALUES
  (1, 2,  1, 'manager',   'active'),
  (1, 6,  2, 'team_lead', 'active'),
  (1, 11, 6, 'employee',  'active'),
  (1, 12, 6, 'employee',  'active'),
  (2, 2,  1, 'manager',   'active'),
  (2, 7,  2, 'team_lead', 'active'),
  (2, 14, 7, 'employee',  'active'),
  (2, 15, 7, 'employee',  'active'),
  (3, 3,  1, 'manager',   'active'),
  (3, 8,  3, 'team_lead', 'active'),
  (3, 17, 8, 'employee',  'active'),
  (4, 4,  1, 'manager',   'active'),
  (4, 9,  4, 'team_lead', 'active'),
  (4, 20, 9, 'employee',  'active'),
  (5, 5,  1, 'manager',   'active'),
  (5, 10, 5, 'team_lead', 'active'),
  (5, 22, 10,'employee',  'active'),
  (6, 3,  1, 'manager',   'active'),
  (7, 4,  1, 'manager',   'active'),
  (8, 2,  1, 'manager',   'active')
ON DUPLICATE KEY UPDATE assignment_role = VALUES(assignment_role), status = VALUES(status);

-- ── Tasks ─────────────────────────────────────────────────────────
INSERT INTO tasks (task_id, project_id, task_title, description, created_by, priority, status, deadline)
VALUES
  -- CRM Phase 2 (project 1)
  (1,  1, 'Design CRM database schema',     'Create normalized ERD and schema for CRM module',  6,  'high',   'approved',           '2025-02-28'),
  (2,  1, 'Build REST API endpoints',       'Create CRUD endpoints for CRM entities',           6,  'high',   'approved',           '2025-03-31'),
  (3,  1, 'Implement JWT auth flow',        'Secure CRM with JWT authentication',               6,  'urgent', 'in_progress',        '2025-07-15'),
  (4,  1, 'Write integration tests',        'Full test coverage for all API endpoints',         6,  'medium', 'assigned',           '2025-07-25'),

  -- Mobile App Redesign (project 2)
  (5,  2, 'UI component library setup',     'Build reusable React Native component library',    7,  'high',   'in_progress',        '2025-07-18'),
  (6,  2, 'Home screen redesign',           'Redesign home with new design system',             7,  'high',   'submitted',          '2025-07-10'),
  (7,  2, 'Push notification integration', 'Implement FCM push notifications',                 7,  'medium', 'assigned',           '2025-08-01'),

  -- Product Analytics v3 (project 3)
  (8,  3, 'Analytics dashboard wireframes', 'Create wireframes for new analytics views',       8,  'medium', 'approved',           '2025-03-15'),
  (9,  3, 'User funnel tracking',           'Implement user journey funnel analytics',          8,  'high',   'revision_required',  '2025-07-20'),

  -- Infra Automation (project 4)
  (10, 4, 'CI/CD pipeline setup',           'Configure GitHub Actions workflows',              9,  'high',   'in_progress',        '2025-07-30'),
  (11, 4, 'Docker containerisation',        'Dockerise all backend services',                  9,  'urgent', 'assigned',           '2025-08-15'),

  -- Data Pipeline v3 (project 5)
  (12, 5, 'Kafka consumer setup',           'Implement Kafka consumers for data ingestion',    10, 'urgent', 'in_progress',        '2025-07-05'),
  (13, 5, 'Data lake schema design',        'Design Parquet schema for data lake',             10, 'high',   'approved',           '2025-06-30'),
  (14, 5, 'Real-time dashboard',            'Build live metrics streaming dashboard',          10, 'medium', 'submitted',          '2025-07-20'),

  -- Security Audit (project 7)
  (15, 7, 'Penetration test report',        'Conduct pen test and compile findings',           9,  'urgent', 'submitted',          '2025-07-08'),
  (16, 7, 'Patch critical vulnerabilities', 'Fix all critical CVEs identified in audit',       9,  'urgent', 'assigned',           '2025-07-31')

ON DUPLICATE KEY UPDATE
  task_title = VALUES(task_title),
  status     = VALUES(status),
  priority   = VALUES(priority),
  deadline   = VALUES(deadline);

-- ── Task assignments ──────────────────────────────────────────────
INSERT INTO task_assignments (task_id, employee_id, assigned_by, status, completed_at)
VALUES
  (1,  11, 6,  'approved',           '2025-03-01 10:00:00'),
  (2,  12, 6,  'approved',           '2025-04-05 11:00:00'),
  (3,  11, 6,  'in_progress',        NULL),
  (4,  13, 6,  'assigned',           NULL),
  (5,  14, 7,  'in_progress',        NULL),
  (6,  15, 7,  'submitted',          NULL),
  (7,  14, 7,  'assigned',           NULL),
  (8,  17, 8,  'approved',           '2025-03-20 09:00:00'),
  (9,  18, 8,  'revision_required',  NULL),
  (10, 20, 9,  'in_progress',        NULL),
  (11, 21, 9,  'assigned',           NULL),
  (12, 22, 10, 'in_progress',        NULL),
  (13, 22, 10, 'approved',           '2025-07-02 14:00:00'),
  (14, 23, 10, 'submitted',          NULL),
  (15, 20, 9,  'submitted',          NULL),
  (16, 21, 9,  'assigned',           NULL)
ON DUPLICATE KEY UPDATE status = VALUES(status), completed_at = VALUES(completed_at);

-- ── Task reviews ──────────────────────────────────────────────────
INSERT INTO task_reviews (task_id, assignment_id, reviewer_id, review_status, quality_rating, comments)
VALUES
  (1,  1, 6,  'approved', 5, 'Excellent schema design — well normalized.'),
  (2,  2, 6,  'approved', 4, 'Solid implementation, minor refactor on error handling.'),
  (8,  8, 8,  'approved', 5, 'Very clean wireframes, stakeholders loved them.'),
  (13, 13,10, 'approved', 4, 'Good schema, consider adding partition keys.')
ON DUPLICATE KEY UPDATE quality_rating = VALUES(quality_rating), comments = VALUES(comments);
