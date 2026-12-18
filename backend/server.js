import express from "express";
import cors from "cors";

import "./config/env.js";
import pool from "./config/database.js";
import authRoutes              from "./routes/authRoutes.js";
import userRoutes              from "./routes/userRoutes.js";
import dashboardRoutes         from "./routes/dashboardRoutes.js";
import projectAssignmentRoutes from "./routes/projectAssignmentRoutes.js";
import taskRoutes              from "./routes/taskRoutes.js";
import adminRoutes             from "./routes/adminRoutes.js";
import notificationRoutes      from "./routes/notificationRoutes.js";
import slaRoutes               from "./routes/slaRoutes.js";
import projectRoutes           from "./routes/projectRoutes.js";
import calendarRoutes          from "./routes/calendarRoutes.js";
import { initializeRevokedTokens } from "./services/revokedTokens.js";
import { startSlaScheduler } from "./services/slaScheduler.js";
import { verifySlaSchema } from "./services/slaSchema.js";

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
}));
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ success: true, message: "IT Workflow API running" });
});

app.get("/api/health", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT DATABASE() AS database_name");
    res.json({ success: true, database: rows[0].database_name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Database connection failed" });
  }
});

app.use("/api/auth",               authRoutes);
app.use("/api/users",              userRoutes);
app.use("/api/dashboard",          dashboardRoutes);
app.use("/api/project-assignments",projectAssignmentRoutes);
app.use("/api/tasks",              taskRoutes);
app.use("/api/admin",              adminRoutes);
app.use("/api/notifications",      notificationRoutes);
app.use("/api/sla",                slaRoutes);
app.use("/api/projects",           projectRoutes);
app.use("/api/calendar",           calendarRoutes);

const startServer = async () => {
  await verifySlaSchema();
  await initializeRevokedTokens();
  app.listen(process.env.PORT || 4000, () => {
    console.log(`Backend running at http://localhost:${process.env.PORT || 4000}`);
    startSlaScheduler();
  });
};

startServer().catch(async (error) => {
  console.error("Backend startup failed:", error.code || error.message);
  await pool.end();
  process.exitCode = 1;
});
