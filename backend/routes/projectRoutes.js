import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { allowRoles }   from '../middleware/roleMiddleware.js';
import {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  updateProjectStatus,
  getProjectStats,
} from '../controllers/projectController.js';

const router = express.Router();

/* All routes require authentication */
router.use(authenticate);

/* Stats — admin + manager */
router.get('/stats',
  allowRoles('admin', 'manager'),
  getProjectStats
);

/* List — all roles (scoped by role in controller) */
router.get('/',
  allowRoles('admin', 'manager', 'team_lead', 'employee'),
  getProjects
);

/* Get single — all roles (access check in controller) */
router.get('/:id',
  allowRoles('admin', 'manager', 'team_lead', 'employee'),
  getProjectById
);

/* Create — admin + manager */
router.post('/',
  allowRoles('admin', 'manager'),
  createProject
);

/* Update — admin + manager */
router.put('/:id',
  allowRoles('admin', 'manager'),
  updateProject
);

/* Update status — admin + manager */
router.patch('/:id/status',
  allowRoles('admin', 'manager'),
  updateProjectStatus
);

export default router;
