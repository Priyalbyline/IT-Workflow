import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { allowRoles }   from '../middleware/roleMiddleware.js';
import {
  getOverview,
  getRecentActivity,
  getProjects,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  getDepartments,
  createDepartment,
  updateDepartment,
  setDepartmentStatus,
  assignDepartmentMember,
  getTeams,
  getManagers,
  getProductivity,
} from '../controllers/adminController.js';


const router    = express.Router();
const adminOnly = [authenticate, allowRoles('admin')];

router.get('/overview',           ...adminOnly, getOverview);
router.get('/activity',           ...adminOnly, getRecentActivity);
router.get('/projects',           ...adminOnly, getProjects);
router.get('/users',              ...adminOnly, getUsers);
router.get('/users/:id',          ...adminOnly, getUserById);
router.post('/users',             ...adminOnly, createUser);
router.put('/users/:id',          ...adminOnly, updateUser);
router.patch('/users/:id/status', ...adminOnly, toggleUserStatus);
router.get('/departments',        ...adminOnly, getDepartments);
router.post('/departments',       ...adminOnly, createDepartment);
router.put('/departments/:id',    ...adminOnly, updateDepartment);
router.patch('/departments/:id/status', ...adminOnly, setDepartmentStatus);
router.post('/departments/:id/members', ...adminOnly, assignDepartmentMember);
router.get('/teams',              ...adminOnly, getTeams);
router.get('/managers',           ...adminOnly, getManagers);
router.get('/productivity',       ...adminOnly, getProductivity);

export default router;
