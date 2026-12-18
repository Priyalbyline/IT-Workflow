import pool from "../config/database.js";

const positiveId = (value) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

export const getNotifications = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  try {
    const [notifications] = await pool.execute(
      `SELECT notification_id AS id, event_type AS type, title, message,
              read_at, created_at, task_assignment_id
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, notification_id DESC
       LIMIT 30`,
      [userId]
    );
    const [counts] = await pool.execute(
      "SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = ? AND read_at IS NULL",
      [userId]
    );
    return res.json({
      success: true,
      data: {
        notifications,
        unreadCount: Number(counts[0]?.unread_count || 0)
      }
    });
  } catch (error) {
    console.error("Notification query failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to load notifications"
    });
  }
};

export const markNotificationRead = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  const notificationId = positiveId(req.params?.notificationId);
  if (!userId || !notificationId) {
    return res.status(400).json({ success: false, message: "A valid notification is required" });
  }

  try {
    const [result] = await pool.execute(
      `UPDATE notifications
       SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE notification_id = ? AND user_id = ?`,
      [notificationId, userId]
    );
    if (!result.affectedRows) {
      const [rows] = await pool.execute(
        "SELECT notification_id FROM notifications WHERE notification_id = ? AND user_id = ?",
        [notificationId, userId]
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: "Notification not found" });
      }
    }
    return res.json({ success: true, message: "Notification marked as read" });
  } catch (error) {
    console.error("Notification update failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to update notification"
    });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  const userId = positiveId(req.user?.userId);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  try {
    await pool.execute(
      `UPDATE notifications
       SET read_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND read_at IS NULL`,
      [userId]
    );
    return res.json({ success: true, message: "Notifications marked as read" });
  } catch (error) {
    console.error("Notification update failed:", error.code || "DATABASE_ERROR");
    return res.status(500).json({
      success: false,
      message: "Unable to update notifications"
    });
  }
};
