import express from "express";
import {
  createTask,
  downloadTaskAttachment,
  getTaskOptions,
  getTaskHistory,
  getTasks,
  reviewTask,
  startTask,
  submitTask,
  updateTaskSla
} from "../controllers/taskController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { acceptTaskSubmissionFiles } from "../services/taskSubmissionFiles.js";

const router = express.Router();
const taskManagers = ["admin", "manager", "team_lead"];

router.get("/", authenticate, getTasks);
router.get("/options", authenticate, allowRoles(...taskManagers), getTaskOptions);
router.get(
  "/:taskId/history",
  authenticate,
  allowRoles("admin", "manager", "team_lead", "employee"),
  getTaskHistory
);
router.get(
  "/:taskId/attachments/:attachmentId",
  authenticate,
  allowRoles("admin", "manager", "team_lead", "employee"),
  downloadTaskAttachment
);
router.post("/", authenticate, allowRoles(...taskManagers), createTask);
router.patch("/:taskId/sla", authenticate, allowRoles(...taskManagers), updateTaskSla);
router.patch(
  "/:taskId/start",
  authenticate,
  allowRoles("employee", "team_lead"),
  startTask
);
router.patch(
  "/:taskId/submit",
  authenticate,
  allowRoles("employee", "team_lead"),
  submitTask
);
router.post(
  "/:taskId/submit",
  authenticate,
  allowRoles("employee", "team_lead"),
  acceptTaskSubmissionFiles,
  submitTask
);
router.patch("/:taskId/review", authenticate, allowRoles(...taskManagers), reviewTask);

export default router;
