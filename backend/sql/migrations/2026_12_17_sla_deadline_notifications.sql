-- Run once in HeidiSQL against the active it_workflow_db before starting the updated backend.
-- Adds optional SLA duration data and private in-app deadline notification storage.

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS sla_duration_hours SMALLINT UNSIGNED NULL DEFAULT NULL
  AFTER deadline;

ALTER TABLE task_assignments
  ADD COLUMN IF NOT EXISTS sla_due_at DATETIME NULL DEFAULT NULL
  AFTER assigned_at;

CREATE INDEX IF NOT EXISTS idx_task_assignments_sla_due_at
  ON task_assignments (sla_due_at);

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
  UNIQUE KEY uq_notifications_event_user
    (user_id, task_assignment_id, event_type, event_date),
  KEY idx_notifications_user_created (user_id, created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE RESTRICT ON DELETE CASCADE,
  CONSTRAINT fk_notifications_assignment
    FOREIGN KEY (task_assignment_id) REFERENCES task_assignments (task_assignment_id)
    ON UPDATE RESTRICT ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
