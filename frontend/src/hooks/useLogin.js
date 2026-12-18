import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth, ROLE_ROUTES } from '../context/AuthContext';

function normalise(role) {
  return String(role || '').toLowerCase().replace(/[\s-]+/g, '_');
}

/**
 * Encapsulates all login logic so the UI component stays pure presentation.
 */
export function useLogin() {
  const { login }          = useAuth();
  const navigate           = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');

  const clearMessages = () => { setError(''); setSuccess(''); };

  /**
   * @param {{ loginId: string, password: string, remember: boolean }} fields
   */
  const submit = async ({ loginId, password, remember }) => {
    clearMessages();

    /* ── Client-side validation ── */
    if (!loginId.trim()) { setError('Employee ID or email is required.'); return; }
    if (!password)        { setError('Password is required.');             return; }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/login', { loginId, password });

      if (!res.data?.success) {
        setError(res.data?.message || 'Login failed. Please try again.');
        return;
      }

      const { token, user } = res.data;

      setSuccess(`Welcome back, ${user.name || user.email}!`);
      login(user, token, remember);

      const roleKey = normalise(user.role);
      const dest    = ROLE_ROUTES[roleKey];

      if (!dest) {
        setError(`Unknown role "${user.role}". Contact your administrator.`);
        return;
      }

      /* Brief success flash before redirect */
      setTimeout(() => navigate(dest, { replace: true }), 600);

    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error   ||
        (err.message === 'Network Error'
          ? 'Cannot reach the server. Check your connection.'
          : 'Login failed. Please try again.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return { submit, loading, error, success, clearMessages };
}
