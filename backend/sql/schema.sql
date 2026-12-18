CREATE DATABASE IF NOT EXISTS it_workflow_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE it_workflow_db;

CREATE TABLE IF NOT EXISTS roles (
    role_id INT(11) NOT NULL AUTO_INCREMENT,
    role_name VARCHAR(50) NOT NULL,
    description VARCHAR(255) NOT NULL,
    PRIMARY KEY (role_id),
    UNIQUE KEY uq_roles_role_name (role_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO roles (role_id, role_name, description)
VALUES
    (1, 'ADMIN', 'Growth and organization oversight'),
    (2, 'MANAGER', 'Projects and team leads'),
    (3, 'TEAM_LEAD', 'Daily tasks and reviews'),
    (4, 'EMPLOYEE', 'Tasks and work updates')
ON DUPLICATE KEY UPDATE
    role_name = VALUES(role_name),
    description = VALUES(description);

CREATE TABLE IF NOT EXISTS departments (
    department_id INT(11) NOT NULL AUTO_INCREMENT,
    department_name VARCHAR(100) NOT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    PRIMARY KEY (department_id),
    UNIQUE KEY uq_departments_name (department_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
    user_id INT(11) NOT NULL AUTO_INCREMENT,
    role_id INT(11) NOT NULL,
    department_id INT(11) NULL DEFAULT NULL,
    reports_to INT(11) NULL DEFAULT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NULL DEFAULT NULL,
    employee_code VARCHAR(50) NULL DEFAULT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NULL DEFAULT NULL,
    profile_image VARCHAR(255) NULL DEFAULT NULL,
    joining_date DATE NULL DEFAULT NULL,
    status ENUM('active', 'inactive', 'suspended') NULL DEFAULT 'active',
    last_login DATETIME NULL DEFAULT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_email (email),
    UNIQUE KEY uq_users_employee_code (employee_code),
    KEY idx_users_role (role_id),
    KEY idx_users_department (department_id),
    KEY idx_users_reports_to (reports_to),
    CONSTRAINT fk_users_department
        FOREIGN KEY (department_id) REFERENCES departments (department_id)
        ON UPDATE RESTRICT ON DELETE SET NULL,
    CONSTRAINT fk_users_role
        FOREIGN KEY (role_id) REFERENCES roles (role_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_users_supervisor
        FOREIGN KEY (reports_to) REFERENCES users (user_id)
        ON UPDATE RESTRICT ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci AUTO_INCREMENT=1002;

CREATE TABLE IF NOT EXISTS revoked_tokens (
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    PRIMARY KEY (token_hash),
    KEY idx_revoked_tokens_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
