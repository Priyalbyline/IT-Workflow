import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Wraps any route that requires authentication.
 *
 * Props:
 *   allowedRoles  — optional string[] of lowercase_underscore role keys.
 *                   If omitted, any authenticated user is allowed.
 *
 * While the auth context is still rehydrating from the stored token
 * we render nothing (avoids a flash-redirect on hard refresh).
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, roleKey } = useAuth();
  const location = useLocation();

  /* Still checking the stored token — wait silently */
  if (loading) return null;

  /* Not logged in → back to /login, preserving intended destination */
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  /* Role check — 403 bounce if role not in the allowed list */
  if (allowedRoles && !allowedRoles.includes(roleKey)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
