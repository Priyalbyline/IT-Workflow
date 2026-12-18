import '../config/env.js';
import jwt from 'jsonwebtoken';

export const JWT_SECRET = process.env.JWT_SECRET;
export const ROLES = ['ADMIN', 'MANAGER', 'TEAM_LEAD', 'EMPLOYEE'];

export const ROLE_HIERARCHY = {
  ADMIN: 4,
  MANAGER: 3,
  TEAM_LEAD: 2,
  EMPLOYEE: 1,
};

export const authenticate = (req, res, next) => {
  if (!JWT_SECRET) {
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, email, role, departmentId }
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Allowed roles: ${allowedRoles.join(', ')}`,
      });
    }
    next();
  };
};

// 4-role creation hierarchy
export const canCreateRole = (creatorRole, targetRole) => {
  const rules = {
    ADMIN: ['MANAGER', 'TEAM_LEAD', 'EMPLOYEE'],
    MANAGER: ['TEAM_LEAD', 'EMPLOYEE'],
    TEAM_LEAD: ['EMPLOYEE'],
  };
  return rules[creatorRole]?.includes(targetRole) || false;
};