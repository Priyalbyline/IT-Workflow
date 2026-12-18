import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/database.js';
import { JWT_SECRET, ROLES } from '../middleware/auth.js';
import { isBcryptHash, verifyPassword } from '../services/passwords.js';

const router = Router();
const normalizeRole = (role) => String(role).trim().toUpperCase().replace(/[\s-]+/g, '_');

router.post('/login', async (req, res) => {
  const email = typeof req.body?.email === 'string'
    ? req.body.email.trim().toLowerCase()
    : '';
  const password = typeof req.body?.password === 'string'
    ? req.body.password
    : '';
  const role = req.body?.role;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  if (role && !ROLES.includes(role)) {
    return res.status(400).json({ error: 'Select a valid role' });
  }

  if (!JWT_SECRET) {
    console.error('JWT_SECRET is not configured');
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  try {
    const [users] = await pool.execute(
      `SELECT u.user_id AS id,
              CONCAT_WS(' ', u.first_name, u.last_name) AS name,
              u.email,
              u.password_hash,
              r.role_name AS role,
              u.department_id,
              u.status
       FROM users u
       INNER JOIN roles r ON r.role_id = u.role_id
       WHERE u.email = ?
       LIMIT 1`,
      [email]
    );
    const user = users[0];

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.status && user.status.toLowerCase() !== 'active') {
      return res.status(403).json({ error: 'This account is not active' });
    }

    const userRole = normalizeRole(user.role);
    if (!ROLES.includes(userRole)) {
      console.error(`User ${user.id} has unsupported role: ${user.role}`);
      return res.status(403).json({ error: 'This account has an unsupported role' });
    }

    if (role && userRole !== role) {
      return res.status(403).json({
        error: `Account is registered as ${userRole}, not ${role}`,
      });
    }

    if (!isBcryptHash(user.password_hash)) {
      const passwordHash = await bcrypt.hash(password, 12);
      const [result] = await pool.execute(
        'UPDATE users SET password_hash = ? WHERE user_id = ? AND password_hash = ?',
        [passwordHash, user.id, user.password_hash]
      );

      if (result.affectedRows === 0) {
        const [currentUsers] = await pool.execute(
          'SELECT password_hash FROM users WHERE user_id = ? LIMIT 1',
          [user.id]
        );
        if (
          !currentUsers[0] ||
          !(await verifyPassword(password, currentUsers[0].password_hash))
        ) {
          return res.status(401).json({ error: 'Invalid email or password' });
        }
      }
    }

    await pool.execute(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = ?',
      [user.id]
    );

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: userRole,
        departmentId: user.department_id,
      },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: userRole,
        departmentId: user.department_id,
      },
    });
  } catch (error) {
    console.error('Login database request failed:', error.code || error.message);
    return res.status(500).json({
      error: 'Unable to authenticate because the database is unavailable or not configured.',
    });
  }
});

export default router;
