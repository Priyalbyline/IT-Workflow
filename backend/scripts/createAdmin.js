import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import pool from "../config/database.js";

dotenv.config();

async function createAdmin() {
  try {
    const {
      ADMIN_NAME,
      ADMIN_CODE,
      ADMIN_EMAIL,
      ADMIN_PASSWORD
    } = process.env;

    if (!ADMIN_NAME || !ADMIN_CODE || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error("Admin environment details are required");
    }

    const [roles] = await pool.execute(
      "SELECT id FROM roles WHERE role_name = 'admin'"
    );

    if (!roles.length) {
      throw new Error("Admin role not found in roles table");
    }

    const [existing] = await pool.execute(
      "SELECT id FROM users WHERE email = ? OR employee_code = ?",
      [ADMIN_EMAIL, ADMIN_CODE]
    );

    if (existing.length) {
      throw new Error("Admin email or employee code already exists");
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    await pool.execute(
      `INSERT INTO users
       (role_id, first_name, employee_code, email, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [
        roles[0].id,
        ADMIN_NAME,
        ADMIN_CODE,
        ADMIN_EMAIL,
        passwordHash
      ]
    );

    console.log("Admin account created successfully");

  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createAdmin();