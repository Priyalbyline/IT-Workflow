import pool from "../config/database.js";

export const verifySlaSchema = async () => {
  try {
    await pool.query("SELECT sla_duration_hours FROM tasks LIMIT 0");
    await pool.query("SELECT sla_due_at FROM task_assignments LIMIT 0");
    await pool.query("SELECT notification_id FROM notifications LIMIT 0");
  } catch (error) {
    if (["ER_BAD_FIELD_ERROR", "ER_NO_SUCH_TABLE"].includes(error.code)) {
      throw new Error(
        "SLA database changes are missing. Run backend/sql/migrations/2026_12_17_sla_deadline_notifications.sql in HeidiSQL, then restart the backend."
      );
    }
    throw error;
  }
};
