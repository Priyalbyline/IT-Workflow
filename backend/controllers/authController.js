import "../config/env.js";
import pool from "../config/database.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { isBcryptHash, verifyPassword } from "../services/passwords.js";
import { revokeToken } from "../services/revokedTokens.js";

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");

export const login = async (req, res) => {
  try {
    const loginId = typeof req.body?.loginId === "string"
      ? req.body.loginId.trim()
      : typeof req.body?.email === "string"
        ? req.body.email.trim()
        : "";
    const password = typeof req.body?.password === "string"
      ? req.body.password
      : "";
    const requestedRole = typeof req.body?.role === "string"
      ? normalizeRole(req.body.role)
      : "";

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: "Email or employee ID and password are required"
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured");
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured"
      });
    }

    const [users] = await pool.execute(
      `SELECT
         u.user_id AS id,
         u.employee_code,
         u.email,
         u.first_name,
         u.last_name,
         u.password_hash,
         u.status,
         r.role_name
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       WHERE u.employee_code = ? OR u.email = ?
       LIMIT 1`,
      [loginId, loginId]
    );

    if (!users.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid login credentials"
      });
    }

    const user = users[0];
    if (String(user.status || "").toLowerCase() !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive"
      });
    }

    if (!(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({
        success: false,
        message: "Invalid login credentials"
      });
    }

    const role = normalizeRole(user.role_name);
    if (requestedRole && requestedRole !== role) {
      return res.status(403).json({
        success: false,
        message: `Account is registered as ${role}, not ${requestedRole}`
      });
    }

    if (!isBcryptHash(user.password_hash)) {
      const passwordHash = await bcrypt.hash(password, 12);
      const [result] = await pool.execute(
        "UPDATE users SET password_hash = ? WHERE user_id = ? AND password_hash = ?",
        [passwordHash, user.id, user.password_hash]
      );

      if (result.affectedRows === 0) {
        const [currentUsers] = await pool.execute(
          "SELECT password_hash FROM users WHERE user_id = ? LIMIT 1",
          [user.id]
        );
        if (
          !currentUsers[0] ||
          !(await verifyPassword(password, currentUsers[0].password_hash))
        ) {
          return res.status(401).json({
            success: false,
            message: "Invalid login credentials"
          });
        }
      }
    }

    await pool.execute(
      "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = ?",
      [user.id]
    );

    const token = jwt.sign(
      { userId: user.id, role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        employeeCode: user.employee_code,
        name: `${user.first_name} ${user.last_name || ""}`.trim(),
        email: user.email,
        role: role.toUpperCase()
      }
    });
  } catch (error) {
    console.error("Login error:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const [users] = await pool.execute(
      `SELECT u.user_id AS id,
              u.employee_code,
              u.email,
              u.first_name,
              u.last_name,
              u.phone,
              u.joining_date,
              r.role_name,
              department.department_name,
              team.team_name,
              TRIM(CONCAT(COALESCE(supervisor.first_name, ''), ' ', COALESCE(supervisor.last_name, ''))) AS supervisor_name
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN teams team ON team.team_id = u.team_id
       LEFT JOIN departments department
         ON department.department_id = COALESCE(u.department_id, team.department_id)
       LEFT JOIN users supervisor
         ON supervisor.user_id = COALESCE(team.team_lead_id, u.reports_to)
       WHERE u.user_id = ? AND u.status = 'active'`,
      [req.user.userId]
    );

    if (!users.length) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const user = users[0];
    return res.json({
      success: true,
      user: {
        id: user.id,
        employeeCode: user.employee_code,
        name: `${user.first_name} ${user.last_name || ""}`.trim(),
        email: user.email,
        role: normalizeRole(user.role_name),
        phone: user.phone,
        joiningDate: user.joining_date,
        departmentName: user.department_name,
        teamName: user.team_name,
        supervisorName: user.supervisor_name.trim()
      }
    });
  } catch (error) {
    console.error("Get current user failed:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve user"
    });
  }
};

export const logout = async (req, res) => {
  const expiresAt = Number(req.user?.exp);
  if (!req.authToken || !Number.isFinite(expiresAt)) {
    return res.status(401).json({
      success: false,
      message: "A valid session is required"
    });
  }

  try {
    await revokeToken(req.authToken, expiresAt);
    return res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout failed:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to invalidate the current session"
    });
  }
};
