import express from "express";
import { getUsers, getRoles } from "../controllers/userController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get("/", authenticate, allowRoles("admin"), getUsers);
router.get("/roles", authenticate, allowRoles("admin"), getRoles);

export default router;