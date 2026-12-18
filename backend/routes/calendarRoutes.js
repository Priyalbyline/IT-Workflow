import express from 'express';
import { authenticate }         from '../middleware/authMiddleware.js';
import { allowRoles }           from '../middleware/roleMiddleware.js';
import { getCalendarEvents, updateEventDeadline } from '../controllers/calendarController.js';

const router = express.Router();

/* All calendar routes require authentication */
router.use(authenticate);

/* GET /api/calendar — all roles, controller handles scoping */
router.get(
  '/',
  allowRoles('admin', 'manager', 'team_lead', 'employee'),
  getCalendarEvents
);

/* PATCH /api/calendar/events/:id/deadline — drag-drop, restricted roles */
router.patch(
  '/events/:id/deadline',
  allowRoles('admin', 'manager', 'team_lead'),
  updateEventDeadline
);

export default router;
