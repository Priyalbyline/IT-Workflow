import express from "express";
import { getSlaReport } from "../controllers/slaController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get(
  "/reports",
  authenticate,
  allowRoles("admin", "manager", "team_lead"),
  getSlaReport
);

export default router;
