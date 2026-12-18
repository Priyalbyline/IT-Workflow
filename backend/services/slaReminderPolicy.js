export const buildSlaNotificationEvents = (task, today, adminIds = []) => {
  const title = String(task.task_title || "Task");
  const daysUntilDeadline = Number(task.days_until_deadline);
  const daysOverdue = Number(task.days_overdue);
  const recipients = [
    task.employee_id,
    task.supervisor_id,
    task.team_lead_id,
    task.manager_id
  ];
  const events = [];
  const reminderMessage = `“${title}” is due ${task.deadline}.`;

  if (daysUntilDeadline === 1) {
    events.push({
      recipients,
      type: "deadline_reminder_1_day",
      eventDate: task.deadline,
      title: "Task due tomorrow",
      message: reminderMessage
    });
  } else if (daysUntilDeadline === 0) {
    events.push({
      recipients,
      type: "deadline_reminder_due_today",
      eventDate: task.deadline,
      title: "Task due today",
      message: reminderMessage
    });
  } else if (daysOverdue >= 1) {
    events.push({
      recipients,
      type: "deadline_reminder_overdue_daily",
      eventDate: today,
      title: "Task is overdue",
      message: `“${title}” was due ${task.deadline} and is still open.`
    });

    if (String(task.priority).toLowerCase() === "urgent") {
      events.push({
        recipients: [task.supervisor_id, task.team_lead_id, task.manager_id],
        type: "critical_task_escalation",
        eventDate: task.deadline,
        title: "Critical task escalation",
        message: `Critical task “${title}” is overdue. Please review and assign follow-up.`
      });
      if (daysOverdue >= 2) {
        events.push({
          recipients: adminIds,
          type: "critical_task_admin_escalation",
          eventDate: task.deadline,
          title: "Critical task needs attention",
          message: `Critical task “${title}” has been overdue for at least 24 hours.`
        });
      }
    }
  }

  return events;
};
