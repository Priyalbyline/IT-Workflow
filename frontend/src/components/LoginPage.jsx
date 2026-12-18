import React, { useState, useId } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useLogin } from '../hooks/useLogin';
import usePageTitle from '../hooks/usePageTitle';
import ITWorkflowLogo from '../assets/ITWorkflowLogo';
import loginIllustration from '../assets/it-workflow-login.png';
import './LoginPage.css';

/* ═══════════════════════════════════════════════════════════════════
   MAIN LoginPage
   ═══════════════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const uid = useId();
  const location = useLocation();
  usePageTitle('Sign In');

  const [loginId, setLoginId]   = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [remember, setRemember] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [fe, setFe]             = useState({ loginId: '', password: '' });

  const { submit, loading, error, success, clearMessages } = useLogin();

  /* Blur-time per-field validation */
  const validate = (name, value) => {
    let msg = '';
    if (name === 'loginId') {
      if (!value.trim()) {
        msg = 'Email address is required.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        msg = 'Enter a valid email address.';
      }
    }
    if (name === 'password') {
      if (!value)              msg = 'Password is required.';
      else if (value.length < 4) msg = 'Must be at least 4 characters.';
    }
    setFe(p => ({ ...p, [name]: msg }));
    return msg;
  };

  /* Submit */
  const handleSubmit = (e) => {
    e.preventDefault();
    const e1 = validate('loginId', loginId);
    const e2 = validate('password', password);
    if (e1 || e2) return;
    setForgotNotice(false);
    submit({ loginId, password, remember });
  };

  /* Controlled input helper */
  const onChange = (setter, name) => (ev) => {
    setter(ev.target.value);
    clearMessages();
    if (fe[name]) setFe(p => ({ ...p, [name]: '' }));
  };

  return (
    <div className="lp">

      {/* ─────────────────────────────────────────────────────────
          LEFT — illustration panel
      ───────────────────────────────────────────────────────── */}
      <aside className="lp-left" aria-label="Login illustration">
        <div className="lp-left-body">
          <img
            src={loginIllustration}
            alt="IT Workflow Login Illustration"
            className="login-illustration"
          />
          <p className="lp-left-caption">Smarter Workflow. Greater Productivity.</p>
        </div>
      </aside>

      {/* ─────────────────────────────────────────────────────────
          RIGHT — login form
      ───────────────────────────────────────────────────────── */}
      <section className="lp-right">
        <header className="lp-brand-heading">
          <ITWorkflowLogo height={58} />
          <p>Your Smart IT Project &amp; Employee Workflow Management Platform</p>
        </header>

        <div className="lp-login-card">
          {location.state?.logoutWarning && (
            <div className="lp-alert lp-alert-error" role="alert">
              <AlertCircle size={15} />
              <span>{location.state.logoutWarning}</span>
            </div>
          )}
          {/* Global alerts */}
          {error && (
            <div className="lp-alert lp-alert-error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="lp-alert lp-alert-success" role="status">
              <CheckCircle2 size={15} />
              <span>{success}</span>
            </div>
          )}

          {/* Form */}
          <form
            className="lp-form"
            onSubmit={handleSubmit}
            noValidate
            aria-label="Sign in"
          >
            {/* ── Email field ── */}
            <div className="lp-field">
              <label htmlFor={`${uid}-email`} className="lp-label">
                Email Address
                <span className="lp-req" aria-hidden="true"> *</span>
              </label>
              <div className="lp-input-wrap">
                <span className="lp-input-ico" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <input
                  id={`${uid}-email`}
                  type="email"
                  className={`lp-input${fe.loginId ? ' lp-input-err' : ''}`}
                  value={loginId}
                  onChange={onChange(setLoginId, 'loginId')}
                  onBlur={() => validate('loginId', loginId)}
                  placeholder="Enter your email address"
                  autoComplete="email"
                  autoFocus
                  aria-required="true"
                  aria-invalid={!!fe.loginId}
                  aria-describedby={fe.loginId ? `${uid}-email-err` : undefined}
                />
              </div>
              {fe.loginId && (
                <span id={`${uid}-email-err`} className="lp-field-msg" role="alert">
                  <AlertCircle size={12} /> {fe.loginId}
                </span>
              )}
            </div>

            {/* ── Password field ── */}
            <div className="lp-field">
              <label htmlFor={`${uid}-pw`} className="lp-label">
                Password
                <span className="lp-req" aria-hidden="true"> *</span>
              </label>
              <div className="lp-input-wrap">
                <span className="lp-input-ico" aria-hidden="true">
                  <Lock size={17} />
                </span>
                <input
                  id={`${uid}-pw`}
                  type={showPw ? 'text' : 'password'}
                  className={`lp-input${fe.password ? ' lp-input-err' : ''}`}
                  value={password}
                  onChange={onChange(setPassword, 'password')}
                  onBlur={() => validate('password', password)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  aria-required="true"
                  aria-invalid={!!fe.password}
                  aria-describedby={fe.password ? `${uid}-pw-err` : undefined}
                />
                <button
                  type="button"
                  className="lp-eye"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  aria-pressed={showPw}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fe.password && (
                <span id={`${uid}-pw-err`} className="lp-field-msg" role="alert">
                  <AlertCircle size={12} /> {fe.password}
                </span>
              )}
            </div>

            {/* ── Keep signed in + Forgot password ── */}
            <div className="lp-aux">
              <label className="lp-remember">
                <input
                  type="checkbox"
                  className="lp-checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  aria-label="Keep me signed in"
                />
                <span className="lp-remember-txt">Keep me signed in</span>
              </label>
              <button
                type="button"
                className="lp-forgot"
                onClick={() => setForgotNotice(true)}
              >
                Forgot password?
              </button>
            </div>
            {forgotNotice && (
              <p className="lp-forgot-message" role="status">
                Please contact your administrator to reset your password.
              </p>
            )}

            {/* ── Sign In button ── */}
            <button
              type="submit"
              className="lp-btn"
              disabled={loading || !!success}
            >
              {loading ? (
                <>
                  <span className="lp-spinner" role="status" aria-label="Signing in" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign In <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          {/* Secure footer */}
          <div className="lp-secure">
            <ShieldCheck size={13} aria-hidden="true" />
            Secure · Authorized users only
          </div>
        </div>

        <p className="lp-copy">
          © {new Date().getFullYear()} IT Workflow Management System. All rights reserved.
        </p>
      </section>
    </div>
  );
}
