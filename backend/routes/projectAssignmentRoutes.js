import express from "express";
import {
  assignTeamLeadToProject,
  assignProjectToManager,
  createManagerTeam,
  getManagerProjectOptions,
  getProjectAssignmentOptions,
  getProjectAssignments
} from "../controllers/projectAssignmentController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get(
  "/manager/options",
  authenticate,
  allowRoles("manager"),
  getManagerProjectOptions
);
router.post(
  "/manager/team-leads",
  authenticate,
  allowRoles("manager"),
  assignTeamLeadToProject
);
router.post(
  "/manager/teams",
  authenticate,
  allowRoles("manager"),
  createManagerTeam
);

router.use(authenticate, allowRoles("admin"));
router.get("/options", getProjectAssignmentOptions);
router.get("/", getProjectAssignments);
router.post("/", assignProjectToManager);

export default router;
