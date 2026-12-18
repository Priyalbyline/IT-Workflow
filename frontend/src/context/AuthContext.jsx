import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

/**
 * Role → route map (matches backend normalised lowercase_underscore values).
 * The authController returns role as uppercase (ADMIN, MANAGER, etc.),
 * so we normalise to lowercase before lookup.
 */
export const ROLE_ROUTES = {
  admin:     '/admin/dashboard',
  manager:   '/manager/dashboard',
  team_lead: '/team-lead/dashboard',
  employee:  '/employee/dashboard',
};

function normalise(role) {
  return String(role || '').toLowerCase().replace(/[\s-]+/g, '_');
}

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true); // initial token-rehydration

  /* ── Rehydrate session from stored token ── */
  useEffect(() => {
    const token =
      localStorage.getItem('workflow_token') ||
      sessionStorage.getItem('workflow_token');
    if (!token) { setLoading(false); return; }

    api.get('/auth/me')
      .then((res) => {
        if (res.data?.user) setUser(res.data.user);
      })
      .catch(() => {
        localStorage.removeItem('workflow_token');
        sessionStorage.removeItem('workflow_token');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const clearUnauthenticatedPage = () => {
      const token =
        localStorage.getItem('workflow_token') ||
        sessionStorage.getItem('workflow_token');
      if (!token) setUser(null);
    };

    window.addEventListener('pageshow', clearUnauthenticatedPage);
    window.addEventListener('storage', clearUnauthenticatedPage);
    return () => {
      window.removeEventListener('pageshow', clearUnauthenticatedPage);
      window.removeEventListener('storage', clearUnauthenticatedPage);
    };
  }, []);

  const login = useCallback((userData, token, remember) => {
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem('workflow_token', token);
    (remember ? sessionStorage : localStorage).removeItem('workflow_token');
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    const token =
      localStorage.getItem('workflow_token') ||
      sessionStorage.getItem('workflow_token');
    localStorage.removeItem('workflow_token');
    sessionStorage.removeItem('workflow_token');
    setUser(null);

    if (!token) return true;

    try {
      await api.post('/auth/logout', {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return true;
    } catch (error) {
      console.error(
        'Unable to invalidate the server session:',
        error.response?.data?.message || error.message
      );
      return false;
    }
  }, []);

  const roleKey  = normalise(user?.role);
  const dashPath = ROLE_ROUTES[roleKey] || '/';

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, roleKey, dashPath }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
