import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import ProtectedRoute   from './components/ProtectedRoute';
import { useAuth }      from './context/AuthContext';

/* Auth pages */
import LoginPage          from './components/LoginPage';
import Unauthorized       from './pages/Unauthorized';

/* Role dashboards */
import AdminDashboardPage from './pages/AdminDashboardPage';   // ← new full admin
import Dashboard          from './pages/Dashboard';            // kept for reference
import ManagerDashboard   from './components/ManagerDashboard';
import TaskBoard          from './components/TaskBoard';

/**
 * Passes the authenticated user + logout to components that expect them as props.
 */
function WithUser({ Component, ...props }) {
  const { user, logout } = useAuth();
  return <Component {...props} currentUser={user} onLogout={logout} />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* ── Public ─────────────────────────────────────────── */}
        <Route path="/login"        element={<LoginPage />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* ── Admin ──────────────────────────────────────────── */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <WithUser Component={AdminDashboardPage} />
            </ProtectedRoute>
          }
        />

        {/* ── Manager ────────────────────────────────────────── */}
        <Route
          path="/manager/dashboard"
          element={
            <ProtectedRoute allowedRoles={['manager']}>
              <WithUser Component={ManagerDashboard} />
            </ProtectedRoute>
          }
        />

        {/* ── Team Lead ──────────────────────────────────────── */}
        <Route
          path="/team-lead/dashboard"
          element={
            <ProtectedRoute allowedRoles={['team_lead']}>
              <WithUser Component={TaskBoard} />
            </ProtectedRoute>
          }
        />

        {/* ── Employee ───────────────────────────────────────── */}
        <Route
          path="/employee/dashboard"
          element={
            <ProtectedRoute allowedRoles={['employee']}>
              <WithUser Component={TaskBoard} />
            </ProtectedRoute>
          }
        />

        {/* ── Root redirect ──────────────────────────────────── */}
        <Route path="/" element={<RootRedirect />} />

        {/* ── 404 ────────────────────────────────────────────── */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}

function RootRedirect() {
  const { user, loading, dashPath } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? dashPath : '/login'} replace />;
}
