import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  Chip,
  Grid,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  LayoutDashboard, Users, Briefcase, UserCheck, UserRound,
  Building2, UsersRound, BarChart3, Settings,
  Plus, Search, X, Eye, Edit2, ToggleLeft,
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight,
  FolderOpen, ClipboardList, Columns,
  TrendingUp, Clock, Filter, Code2, FlaskConical, Headphones,
  Mail, MoreVertical, Palette, UserPlus, CalendarDays,
} from 'lucide-react';
import api from '../api/client';
import TaskBoard from '../components/TaskBoard';
import DashboardShell from '../components/DashboardShell';
import SlaReports from '../components/SlaReports';
import {
  ComboChartCard,
  DonutOverviewCard,
  MiniSparklineCard,
  ProjectHighlightsCard,
  RecentActivityTable,
  ScheduleCard,
  StatCard,
} from '../components/AdminDashboardWidgets';
import './AdminDashboardPage.css';
import CalendarSection from './CalendarSection';
import UpcomingDeadlinesWidget from '../components/UpcomingDeadlinesWidget';

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   HELPERS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
const rk = (v) => String(v || '').toLowerCase().replace(/[\s-]+/g, '_');
const initials = (name = '') =>
  String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || 'U';
const fmtDate = (v) => {
  if (!v) return 'â€”';
  try { return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return 'â€”'; }
};
const avatarClass = (role) => {
  const m = { manager: 'adm-avatar-v', team_lead: 'adm-avatar-a', employee: 'adm-avatar-t', admin: '' };
  return m[rk(role)] || '';
};
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const USER_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'suspended', label: 'Suspended' },
];

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   MICRO COMPONENTS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function RoleBadge({ role }) {
  const k = rk(role);
  const labels = { admin: 'Admin', manager: 'Manager', team_lead: 'Team Lead', employee: 'Employee' };
  return <span className={`adm-badge adm-badge-${k}`}>{labels[k] || role}</span>;
}

function StatusBadge({ status }) {
  const s = rk(status);
  const labels = { active: 'Active', inactive: 'Inactive', suspended: 'Suspended' };
  return (
    <span className={`adm-badge adm-badge-${s}`}>
      <span className="adm-badge-dot" />{labels[s] || s}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const p = rk(priority);
  const labels = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical', urgent: 'Critical' };
  const cls = { low: 'adm-badge-low', medium: 'adm-badge-medium', high: 'adm-badge-high', critical: 'adm-badge-critical', urgent: 'adm-badge-critical' };
  return <span className={`adm-badge ${cls[p] || 'adm-badge-low'}`}>{labels[p] || priority}</span>;
}

function TaskStatusBadge({ status }) {
  const s = rk(status);
  const map = {
    todo:         { label: 'To Do',       cls: 'adm-badge-todo'        },
    in_progress:  { label: 'In Progress', cls: 'adm-badge-in_progress' },
    submitted:    { label: 'Submitted',   cls: 'adm-badge-submitted'   },
    approved:     { label: 'Approved',    cls: 'adm-badge-approved'    },
    revision:     { label: 'Revision',    cls: 'adm-badge-revision'    },
    revision_required:{ label:'Revision', cls: 'adm-badge-revision'    },
  };
  const { label, cls } = map[s] || { label: status, cls: 'adm-badge-todo' };
  return <span className={`adm-badge ${cls}`}>{label}</span>;
}

function ProjectStatusBadge({ status }) {
  const s = rk(status).replace(/_/g, '-');
  const labels = { planning:'Planning','in-progress':'In Progress', completed:'Completed','on-hold':'On Hold', cancelled:'Cancelled' };
  return <span className={`adm-badge adm-badge-${s}`}>{labels[s] || status}</span>;
}

function Spinner({ text = 'Loadingâ€¦' }) {
  return <div className="adm-spinner-wrap"><span className="adm-spinner" /><span>{text}</span></div>;
}

function Empty({ icon: Icon = Users, title = 'No records found', desc = 'Try adjusting your search or filters.' }) {
  return (
    <div className="adm-empty">
      <Icon size={28} className="adm-empty-icon" />
      <h4>{title}</h4>
      <p>{desc}</p>
    </div>
  );
}

function ErrorRow({ msg }) {
  return <div className="adm-error-row"><AlertCircle size={15} />{msg}</div>;
}

function ProgressBar({ value, colorClass }) {
  const pct = clamp(value || 0, 0, 100);
  const cls = pct >= 80 ? 'adm-progress-fill-green' : pct >= 50 ? '' : 'adm-progress-fill-amber';
  return (
    <div className="adm-progress-wrap">
      <div className="adm-progress-bar">
        <div className={`adm-progress-fill ${colorClass || cls}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="adm-progress-pct">{pct}%</span>
    </div>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   PAGINATION HOOK
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function usePagination(items, perPage = 10) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const safePage   = clamp(page, 1, totalPages);
  if (page !== safePage) setPage(safePage);
  const slice = items.slice((safePage - 1) * perPage, safePage * perPage);
  return { slice, page: safePage, setPage, totalPages, total: items.length, perPage };
}

function Pagination({ page, totalPages, total, perPage, setPage }) {
  if (total === 0) return null;
  const start = (page - 1) * perPage + 1;
  const end   = Math.min(page * perPage, total);
  const pages = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    const left  = Math.max(1, page - 2);
    const right = Math.min(totalPages, page + 2);
    if (left > 1)           pages.push(1);
    if (left > 2)           pages.push('â€¦');
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < totalPages - 1) pages.push('â€¦');
    if (right < totalPages)     pages.push(totalPages);
  }
  return (
    <div className="adm-pagination">
      <span className="adm-page-info">Showing {start}â€“{end} of {total}</span>
      <div className="adm-page-btns">
        <button className="adm-page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
          <ChevronLeft size={13} />
        </button>
        {pages.map((p, i) =>
          p === 'â€¦' ? <span key={`e${i}`} style={{ padding: '0 4px', color: 'var(--text-soft)', fontSize: 12 }}>â€¦</span> :
          <button key={p} className={`adm-page-btn${page === p ? ' current' : ''}`} onClick={() => setPage(p)}>{p}</button>
        )}
        <button className="adm-page-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
          <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   ADD / EDIT USER MODAL
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function UserModal({ mode, user, onClose, onSaved }) {
  const isEdit = mode === 'edit';
  const [form, setForm] = useState({
    employee_code: user?.employee_code || '',
    first_name:    user?.first_name    || '',
    last_name:     user?.last_name     || '',
    email:         user?.email         || '',
    phone:         user?.phone         || '',
    password:      '',
    role_id:       user?.role_id       || '',
    department_id: user?.department_id || '',
    team_id:       user?.team_id       || '',
    reports_to:    user?.reports_to    || '',
    joining_date:  user?.joining_date ? user.joining_date.slice(0, 10) : '',
    status:        user?.status        || 'active',
  });
  const [depts,    setDepts]   = useState([]);
  const [teams,    setTeams]   = useState([]);
  const [managers, setManagers]= useState([]);
  const [roles,    setRoles]   = useState([]);
  const [optionsError, setOptionsError] = useState('');
  const [saving,   setSaving]  = useState(false);
  const [err,      setErr]     = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    const requests = [
      ['departments', api.get('/admin/departments')],
      ['teams', api.get('/admin/teams')],
      ['managers', api.get('/admin/managers')],
      ['roles', api.get('/users/roles')],
    ];

    Promise.allSettled(requests.map(([, request]) => request)).then(results => {
      if (!active) return;

      const options = Object.fromEntries(requests.map(([key], index) => [key, results[index]]));
      if (options.departments.status === 'fulfilled') setDepts(options.departments.value.data.data || []);
      if (options.teams?.status === 'fulfilled') setTeams(options.teams.value.data.data || []);
      if (options.managers.status === 'fulfilled') setManagers(options.managers.value.data.data || []);
      if (options.roles.status === 'fulfilled') setRoles(options.roles.value.data.data || []);

      const failedRequest = results
        .find(result => result.status === 'rejected');
      setOptionsError(
        failedRequest?.reason?.response?.data?.message
          || (failedRequest ? 'Some account options could not be loaded.' : '')
      );
    });

    return () => { active = false; };
  }, []);

  const set = (k) => (e) => {
    setForm(f => ({ ...f, [k]: e.target.value }));
    setFieldErrors(errors => ({ ...errors, [k]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!form.employee_code.trim()) errors.employee_code = 'Employee ID is required.';
    if (!form.first_name.trim()) errors.first_name = 'First name is required.';
    if (!form.email.trim()) errors.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.';
    if (!form.role_id) errors.role_id = 'Select a role.';
    if (!isEdit && !form.password) errors.password = 'Password is required.';
    else if (!isEdit && form.password.length < 6) errors.password = 'Password must be at least 6 characters.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true); setErr('');
    try {
      const payload = { ...form };
      if (isEdit && !payload.password) delete payload.password;
      ['department_id', 'team_id', 'reports_to'].forEach(k => { if (!payload[k]) payload[k] = null; });
      isEdit ? await api.put(`/admin/users/${user.id}`, payload) : await api.post('/admin/users', payload);
      onSaved();
    } catch (ex) { setErr(ex.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="user-modal-title">
      <DialogTitle id="user-modal-title" sx={{ pb: 1 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography variant="h6" fontWeight={700}>{isEdit ? 'Edit User' : 'Add New User'}</Typography>
            <Typography variant="body2" color="text.secondary">
              {isEdit ? `Updating ${user?.first_name} ${user?.last_name || ''}` : 'Enter details for the new account'}
            </Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close" size="small"><X size={18} /></IconButton>
        </Stack>
      </DialogTitle>
      <form onSubmit={handleSubmit} noValidate>
        <DialogContent dividers sx={{ py: 2.5 }}>
          <div className="adm-form-grid">
            {err && <div className="adm-alert adm-alert-error adm-form-span"><AlertCircle size={14} />{err}</div>}
            {optionsError && <div className="adm-form-span"><ErrorRow msg={optionsError} /></div>}
            <Typography className="adm-field-group-title adm-form-span" variant="subtitle2" sx={{ fontWeight: 700 }}>Account details</Typography>
            <TextField id="user-employee-code" label="Employee ID" required fullWidth size="small" value={form.employee_code} onChange={set('employee_code')} error={Boolean(fieldErrors.employee_code)} helperText={fieldErrors.employee_code} />
            <TextField id="user-role" label="Role" required fullWidth size="small" select value={form.role_id} onChange={set('role_id')} error={Boolean(fieldErrors.role_id)} helperText={fieldErrors.role_id}>
              <MenuItem value="">Select role</MenuItem>
              {roles.map(r => <MenuItem key={r.id} value={r.id}>{String(r.role_name).replace(/_/g, ' ')}</MenuItem>)}
            </TextField>
            <TextField id="user-first-name" label="First name" required fullWidth size="small" value={form.first_name} onChange={set('first_name')} error={Boolean(fieldErrors.first_name)} helperText={fieldErrors.first_name} />
            <TextField id="user-last-name" label="Last name" fullWidth size="small" value={form.last_name} onChange={set('last_name')} />
            <TextField id="user-email" label="Email" type="email" required fullWidth size="small" value={form.email} onChange={set('email')} error={Boolean(fieldErrors.email)} helperText={fieldErrors.email} />
            <TextField id="user-phone" label="Phone" fullWidth size="small" value={form.phone} onChange={set('phone')} />
            {!isEdit && <TextField id="user-password" label="Password" type="password" required fullWidth size="small" value={form.password} onChange={set('password')} error={Boolean(fieldErrors.password)} helperText={fieldErrors.password} />}
            <Typography className="adm-field-group-title adm-form-span" variant="subtitle2" sx={{ fontWeight: 700 }}>Organization &amp; reporting</Typography>
            <TextField id="user-department" label="Department" fullWidth size="small" select value={form.department_id} onChange={set('department_id')}>
              <MenuItem value="">No department</MenuItem>
              {depts.map(d => <MenuItem key={d.department_id} value={d.department_id}>{d.department_name}</MenuItem>)}
            </TextField>
            <TextField id="user-team" label="Team" fullWidth size="small" select value={form.team_id} onChange={set('team_id')}>
              <MenuItem value="">No team</MenuItem>
              {teams.map(t => <MenuItem key={t.team_id} value={t.team_id}>{t.team_name}</MenuItem>)}
            </TextField>
            <TextField id="user-manager" label="Reporting manager" fullWidth size="small" select value={form.reports_to} onChange={set('reports_to')}>
              <MenuItem value="">None</MenuItem>
              {managers.map(m => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
            </TextField>
            <TextField id="user-joining-date" label="Joining date" type="date" fullWidth size="small" value={form.joining_date} onChange={set('joining_date')} InputLabelProps={{ shrink: true }} />
            <TextField id="user-status" label="Status" fullWidth size="small" select value={form.status} onChange={set('status')}>
              {USER_STATUS_OPTIONS.map(option => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </TextField>
            </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button type="button" variant="outlined" color="inherit" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving} startIcon={saving ? <span className="adm-spinner" style={{ width: 14, height: 14 }} /> : null}>
            {saving ? 'Savingâ€¦' : isEdit ? 'Save Changes' : 'Create User'}
          </Button>
        </DialogActions>
        </form>
      </Dialog>
  );
}

/* Confirm Modal */
function ConfirmModal({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } };
  return (
    <div className="adm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="adm-modal adm-modal-sm">
        <div className="adm-modal-head">
          <div className="adm-modal-title">{title}</div>
          <button className="adm-modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="adm-modal-body" style={{ fontSize: 13, color: 'var(--text-mid)', lineHeight: 1.6 }}>{message}</div>
        <div className="adm-modal-foot">
          <button className="adm-btn adm-btn-secondary" onClick={onClose}>Cancel</button>
          <button className={`adm-btn ${danger ? 'adm-btn-danger' : 'adm-btn-primary'}`} onClick={run} disabled={busy}>
            {busy ? 'Workingâ€¦' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* View User Modal */
function ViewUserModal({ userId, onClose }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  useEffect(() => {
    api.get(`/admin/users/${userId}`)
      .then(r => setData(r.data.data))
      .catch(e => setError(e.response?.data?.message || 'Unable to load user'))
      .finally(() => setLoading(false));
  }, [userId]);

  const infoRows = data ? [
    ['Employee ID', data.employee_code],
    ['Full Name',   `${data.first_name} ${data.last_name || ''}`.trim()],
    ['Email',       data.email],
    ['Phone',       data.phone || 'â€”'],
    ['Department',  data.department_name || 'â€”'],
    ['Team',        data.team_name || 'â€”'],
    ['Manager',     data.manager_name || 'â€”'],
    ['Team Lead',   data.team_lead_name || 'â€”'],
    ['Joining Date',fmtDate(data.joining_date)],
    ['Last Login',  fmtDate(data.last_login)],
  ] : [];

  const score = data?.productivity_score;

  return (
    <div className="adm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="adm-modal adm-modal-lg">
        <div className="adm-modal-head">
          <div>
            <div className="adm-modal-title">Employee Profile</div>
            {data && <div className="adm-modal-sub">{data.first_name} {data.last_name} Â· <RoleBadge role={data.role_name} /></div>}
          </div>
          <button className="adm-modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="adm-modal-body">
          {loading && <Spinner />}
          {error   && <ErrorRow msg={error} />}
          {data && (
            <>
              <div className="adm-form-grid" style={{ gap: 10, marginBottom: 18 }}>
                {infoRows.map(([k, v]) => (
                  <div key={k}>
                    <div className="adm-label-sm">{k}</div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--c-slate-900)', marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
              <div className="adm-divider" />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 14 }}>
                {[['Assigned', data.tasks_assigned], ['Completed', data.tasks_completed], ['Pending', data.tasks_pending], ['Overdue', data.tasks_overdue]].map(([l, v]) => (
                  <div key={l} style={{ background: 'var(--c-slate-50)', borderRadius: 10, padding: '10px 12px', textAlign: 'center', border: '1px solid var(--border-soft)' }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--c-slate-900)', letterSpacing: '-0.03em' }}>{v || 0}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-soft)', marginTop: 2 }}>{l}</div>
                  </div>
                ))}
              </div>
              <div className="adm-label-sm" style={{ marginBottom: 6 }}>Productivity Score</div>
              {score !== null && score !== undefined
                ? <ProgressBar value={score} />
                : <span className="adm-text-xs">No task data yet</span>}
              {data.avg_rating && <div className="adm-text-xs" style={{ marginTop: 6 }}>Avg review rating: <strong>{data.avg_rating}/5</strong></div>}
            </>
          )}
        </div>
        <div className="adm-modal-foot">
          <button className="adm-btn adm-btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   1. DASHBOARD SECTION
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function DashboardSection({ widgets, activityPeriod }) {
  const [data, setData] = useState(null);
  const [activity, setActivity] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activityError, setActivityError] = useState('');
  const [taskError, setTaskError] = useState('');
  const [projectError, setProjectError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/overview');
      setData(res.data.data);
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to load overview');
    } finally {
      setLoading(false);
    }

    try {
      const res = await api.get(`/admin/activity?period=${encodeURIComponent(activityPeriod)}`);
      setActivity(res.data.data || []);
      setActivityError('');
    } catch (e) {
      setActivityError(e.response?.data?.message || 'Unable to load recent activity');
    }

    const [taskResult, projectResult] = await Promise.allSettled([
      api.get('/tasks'),
      api.get('/projects'),
    ]);
    if (taskResult.status === 'fulfilled') {
      setTasks(taskResult.value.data.data || []);
      setTaskError('');
    } else {
      setTaskError(taskResult.reason.response?.data?.message || 'Unable to load task analytics');
    }
    if (projectResult.status === 'fulfilled') {
      setProjects(projectResult.value.data.data || []);
      setProjectError('');
    } else {
      setProjectError(projectResult.reason.response?.data?.message || 'Unable to load project overview');
    }
  }, [activityPeriod]);
  useEffect(() => { load(); }, [load]);

  const weeklySeries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = dayKey(date);
      const countFor = (field) => tasks.filter((task) => {
        if (!task[field]) return false;
        const eventDate = new Date(task[field]);
        return !Number.isNaN(eventDate.getTime()) && dayKey(eventDate) === key;
      }).length;
      return {
        day: date.toLocaleDateString(undefined, { weekday: 'short' }),
        assigned: countFor('assignedAt'),
        completed: countFor('completedAt'),
        created: countFor('createdAt'),
      };
    });
  }, [tasks]);

  const assignments = tasks.filter((task) => task.assignmentId);
  const completedAssignments = assignments.filter((task) => task.status === 'APPROVED').length;
  const overdueCount = Number(data?.overdue_tasks || 0);
  const pendingCount = Number(data?.pending_tasks || 0);
  const activePeople = Number(data?.total_managers || 0)
    + Number(data?.total_team_leads || 0)
    + Number(data?.total_employees || 0);
  const activeProjects = projects.filter((project) => ['planning', 'in_progress'].includes(String(project.status).toLowerCase())).length;
  const completionRate = assignments.length
    ? Math.round((completedAssignments / assignments.length) * 100)
    : 0;
  const chartItems = [
    { name: 'Completed', value: completedAssignments, color: '#25B865' },
    { name: 'Pending', value: Math.max(0, pendingCount - overdueCount), color: '#3454D1' },
    { name: 'Overdue', value: overdueCount, color: '#D13B4C' },
  ];
  const upcomingTasks = tasks
    .filter((task) => task.deadlineDueAtMs && Number(task.deadlineDueAtMs) >= Date.now() && !['APPROVED', 'CANCELLED'].includes(task.status))
    .sort((left, right) => Number(left.deadlineDueAtMs) - Number(right.deadlineDueAtMs));
  const dueThisWeek = upcomingTasks.filter((task) => Number(task.deadlineDueAtMs) <= Date.now() + 7 * 24 * 60 * 60 * 1000).length;
  const miniTrends = [
    { title: 'Assignments', subtitle: 'Assigned in the last 7 days', dataKey: 'assigned', color: 'blue' },
    { title: 'Completions', subtitle: 'Approved in the last 7 days', dataKey: 'completed', color: 'green' },
    { title: 'New tasks', subtitle: 'Created in the last 7 days', dataKey: 'created', color: 'red' },
  ].map((item) => ({
    ...item,
    data: weeklySeries.map((point) => ({ day: point.day, value: point[item.dataKey] })),
    value: weeklySeries.reduce((sum, point) => sum + point[item.dataKey], 0),
  }));
  const widgetSummary = [
    { label: 'Assigned', value: assignments.length },
    { label: 'Completed', value: completedAssignments },
    { label: 'Pending', value: pendingCount },
    { label: 'Overdue', value: overdueCount },
  ];
  const periodLabel = {
    all: 'All time',
    '7d': 'Last 7 days',
    '30d': 'Last 30 days',
    month: 'This month',
  }[activityPeriod] || 'All time';

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Dashboard</h1>
          <p className="adm-page-desc">A live view of people, projects, task progress, and upcoming deadlines.</p>
        </div>
      </div>

      {error && <ErrorRow msg={error} />}
      {taskError && <ErrorRow msg={taskError} />}
      {projectError && <ErrorRow msg={projectError} />}

      {loading && !data ? <Spinner /> : (
        <>
          {widgets.organization && (
            <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
              <Grid item xs={12} sm={6} xl={3}>
                <StatCard title="Active people" value={activePeople.toLocaleString()} subtitle="Managers, team leads, and employees" icon={Users} color="violet" />
              </Grid>
              <Grid item xs={12} sm={6} xl={3}>
                <StatCard title="Active projects" value={activeProjects.toLocaleString()} subtitle={`${projects.length} total projects`} icon={FolderOpen} color="blue" progress={projects.length ? (activeProjects / projects.length) * 100 : 0} />
              </Grid>
              <Grid item xs={12} sm={6} xl={3}>
                <StatCard title="Task completion" value={`${completedAssignments}/${assignments.length}`} subtitle={`${completionRate}% of assigned tasks approved`} icon={CheckCircle2} color="green" progress={completionRate} />
              </Grid>
              <Grid item xs={12} sm={6} xl={3}>
                <StatCard title="Overdue tasks" value={overdueCount.toLocaleString()} subtitle="Open assignments past deadline" icon={AlertCircle} color="red" progress={assignments.length ? (overdueCount / assignments.length) * 100 : 0} />
              </Grid>
            </Grid>
          )}

          <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
            {widgets.combo && (
              <Grid item xs={12} xl={8}>
                <ComboChartCard
                  data={weeklySeries}
                  summary={[
                    ...widgetSummary.slice(0, 3),
                    { label: 'Due this week', value: dueThisWeek },
                  ]}
                />
              </Grid>
            )}
            {widgets.projects && (
              <Grid item xs={12} xl={widgets.combo ? 4 : 12}>
                <ProjectHighlightsCard projects={projects} />
              </Grid>
            )}
          </Grid>

          {widgets.work && (
            <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
              {miniTrends.map((item) => (
                <Grid item xs={12} md={4} key={item.title}>
                  <MiniSparklineCard title={item.title} subtitle={item.subtitle} value={item.value} data={item.data} color={item.color} />
                </Grid>
              ))}
            </Grid>
          )}

          <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
            {widgets.taskStatus && (
              <Grid item xs={12} xl={4}>
                <DonutOverviewCard data={chartItems} />
              </Grid>
            )}
            {widgets.activity && (
              <Grid item xs={12} xl={widgets.taskStatus ? 8 : 12}>
                <RecentActivityTable activity={activity} error={activityError} periodLabel={periodLabel} />
              </Grid>
            )}
          </Grid>

          {widgets.schedule && (
            <Grid container spacing={1.5}>
              <Grid item xs={12} xl={4}>
                <ScheduleCard tasks={upcomingTasks} />
              </Grid>
              <Grid item xs={12} xl={8}>
                <UpcomingDeadlinesWidget />
              </Grid>
            </Grid>
          )}
        </>
      )}
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   2. EMPLOYEE MANAGEMENT TABLE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function EmployeesSection({ fixedRole, title, desc }) {
  const [users,     setUsers]     = useState([]);
  const [pagination,setPagination]= useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [search,    setSearch]    = useState('');
  const [debouncedQ,setDebouncedQ]= useState('');
  const [roleFilter,setRoleFilter]= useState(fixedRole || '');
  const [statusF,   setStatusF]   = useState('');
  const [deptF,     setDeptF]     = useState('');
  const [depts,     setDepts]     = useState([]);
  const [sortField, setSortField] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [limit,     setLimit]     = useState(20);
  const [page,      setPage]      = useState(1);
  const [modal,     setModal]     = useState(null);
  const [selUser,   setSelUser]   = useState(null);
  const [confirmOpts,setConfirmOpts]= useState(null);
  const debRef = useRef(null);

  useEffect(() => { api.get('/admin/departments').then(r => setDepts(r.data.data || [])).catch(() => {}); }, []);

  useEffect(() => {
    clearTimeout(debRef.current);
    debRef.current = setTimeout(() => { setDebouncedQ(search); setPage(1); }, 400);
    return () => clearTimeout(debRef.current);
  }, [search]);

  const load = useCallback(async (pg = page) => {
    setLoading(true); setError('');
    try {
      const p = new URLSearchParams({ page: pg, limit, sort: sortField, order: sortOrder, ...(debouncedQ && { search: debouncedQ }), ...(roleFilter && { role: roleFilter }), ...(statusF && { status: statusF }), ...(deptF && { department_id: deptF }) });
      const res = await api.get(`/admin/users?${p}`);
      setUsers(res.data.data.users || []);
      setPagination(res.data.data.pagination);
    } catch (e) { setError(e.response?.data?.message || 'Unable to load users'); }
    finally { setLoading(false); }
  }, [page, limit, debouncedQ, roleFilter, statusF, deptF, sortField, sortOrder]);

  useEffect(() => { load(page); }, [load, page]);
  useEffect(() => { setPage(1); load(1); }, [roleFilter, statusF, deptF, limit]);

  const toggleStatus = (u) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    setConfirmOpts({
      title: `${next === 'inactive' ? 'Deactivate' : 'Activate'} account`,
      message: `Set ${u.first_name}'s account to "${next}"?`,
      confirmLabel: next === 'inactive' ? 'Deactivate' : 'Activate',
      danger: next === 'inactive',
      onConfirm: async () => {
        await api.patch(`/admin/users/${u.id}/status`, { status: next });
        setModal(null); setConfirmOpts(null); load(page);
      },
    });
    setSelUser(u); setModal('confirm');
  };

  const { total, totalPages } = pagination;
  const startRow = (pagination.page - 1) * pagination.limit + 1;
  const sortBy = (field) => {
    if (sortField === field) setSortOrder((current) => current === 'asc' ? 'desc' : 'asc');
    else {
      setSortField(field);
      setSortOrder('asc');
    }
    setPage(1);
  };
  const sortableHeading = (label, field) => (
    <button type="button" className="adm-sort-heading" onClick={() => sortBy(field)}>
      {label}{sortField === field ? (sortOrder === 'asc' ? ' â†‘' : ' â†“') : ''}
    </button>
  );

  const sectionTitle = title || (fixedRole === 'MANAGER' ? 'Managers' : fixedRole === 'TEAM_LEAD' ? 'Team Leads' : fixedRole === 'EMPLOYEE' ? 'Employees' : 'Employee Management');
  const sectionDesc  = desc  || `${total} people listed`;

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">{sectionTitle}</h1>
          <p className="adm-page-desc">{sectionDesc}</p>
        </div>
        {!fixedRole && <div className="adm-page-actions">
          <button className="adm-btn adm-btn-primary" onClick={() => { setSelUser(null); setModal('add'); }}>
            <Plus size={14} />Add User
          </button>
        </div>}
      </div>

      {error && <ErrorRow msg={error} />}

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-search-wrap" style={{ flex: '1 1 220px', maxWidth: 300 }}>
            <span className="adm-search-ico"><Search size={14} /></span>
            <input className="adm-input" placeholder="Search name, email, IDâ€¦" value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button className="adm-search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
          </div>
          {!fixedRole && (
            <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}>
              <option value="">All roles</option>
              {['ADMIN','MANAGER','TEAM_LEAD','EMPLOYEE'].map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
            </select>
          )}
          <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={statusF} onChange={e => { setStatusF(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={deptF} onChange={e => { setDeptF(e.target.value); setPage(1); }}>
            <option value="">All departments</option>
            {depts.map(d => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
          </select>
          <div className="adm-toolbar-spacer" />
          <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={limit} onChange={e => { setLimit(Number(e.target.value)); setPage(1); }}>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        {/* Table */}
        <div className="adm-table-scroll">
          <table className="adm-table" style={{ minWidth: 1120 }}>
            <thead>
              <tr>
                <th style={{ width: 42 }}>#</th>
                <th>{sortableHeading('Employee', 'first_name')}</th>
                <th>{sortableHeading('ID', 'employee_code')}</th>
                <th>{sortableHeading('Role', 'role_name')}</th>
                <th>{sortableHeading('Department', 'department_name')}</th>
                <th>{sortableHeading('Team', 'team_name')}</th>
                <th>Manager</th>
                <th>Team Lead</th>
                <th>{sortableHeading('Joining Date', 'joining_date')}</th>
                <th>{sortableHeading('Status', 'status')}</th>
                <th style={{ width: 110 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11}><Spinner /></td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={11}><Empty /></td></tr>
              ) : users.map((u, i) => (
                <tr key={u.id}>
                  <td className="adm-cell-muted">{startRow + i}</td>
                  <td>
                    <div className="adm-cell-person">
                      <span className={`adm-avatar ${avatarClass(u.role_name)}`}>{initials(`${u.first_name} ${u.last_name || ''}`)}</span>
                      <span>
                        <div className="adm-cell-name">{u.first_name} {u.last_name || ''}</div>
                        <div className="adm-cell-sub">{u.email}</div>
                      </span>
                    </div>
                  </td>
                  <td><code style={{ fontSize: 11, background: 'var(--c-slate-100)', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace' }}>{u.employee_code || 'â€”'}</code></td>
                  <td><RoleBadge role={u.role_name} /></td>
                  <td className="adm-cell-soft">{u.department_name || 'â€”'}</td>
                  <td className="adm-cell-soft">{u.team_name || 'â€”'}</td>
                  <td className="adm-cell-soft">{u.manager_name || 'â€”'}</td>
                  <td className="adm-cell-soft">{u.team_lead_name || 'â€”'}</td>
                  <td className="adm-cell-muted">{fmtDate(u.joining_date)}</td>
                  <td><StatusBadge status={u.status} /></td>
                  <td>
                    <div className="adm-actions">
                      <button className="adm-btn adm-btn-icon adm-btn-sm" title="View" onClick={() => { setSelUser(u); setModal('view'); }} aria-label="View">
                        <Eye size={13} />
                      </button>
                      <button className="adm-btn adm-btn-icon adm-btn-sm" title="Edit" onClick={() => { setSelUser(u); setModal('edit'); }} aria-label="Edit">
                        <Edit2 size={13} />
                      </button>
                      <button className={`adm-btn adm-btn-sm ${u.status === 'active' ? 'adm-btn-danger' : 'adm-btn-secondary'}`} title={u.status === 'active' ? 'Deactivate' : 'Activate'} onClick={() => toggleStatus(u)} style={{ padding: '0 7px' }}>
                        <ToggleLeft size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {total > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={totalPages}
            total={total}
            perPage={pagination.limit}
            setPage={(p) => { setPage(p); load(p); }}
          />
        )}
      </div>

      {modal === 'add'  && <UserModal mode="add"  onClose={() => setModal(null)} onSaved={() => { setModal(null); setPage(1); load(1); }} />}
      {modal === 'edit' && selUser && <UserModal mode="edit" user={selUser} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(page); }} />}
      {modal === 'view' && selUser && <ViewUserModal userId={selUser.id} onClose={() => setModal(null)} />}
      {modal === 'confirm' && confirmOpts && <ConfirmModal {...confirmOpts} onClose={() => { setModal(null); setConfirmOpts(null); }} />}
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   5. DEPARTMENTS PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
const departmentIconFor = (name = '') => {
  const value = String(name).toLowerCase();
  if (value.includes('design')) return Palette;
  if (value.includes('develop') || value.includes('engineer')) return Code2;
  if (value.includes('human resource') || value === 'hr') return Users;
  if (value.includes('support') || value.includes('service')) return Headphones;
  if (value.includes('test') || value.includes('quality')) return FlaskConical;
  return Building2;
};

const personInitials = (person = {}) =>
  `${person.first_name?.[0] || ''}${person.last_name?.[0] || ''}`.toUpperCase()
  || String(person.name || '').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  || 'U';

const isActiveProject = (project) => ['planning', 'in_progress'].includes(String(project.status || '').toLowerCase());
const isActiveTask = (task) => !['APPROVED', 'CANCELLED'].includes(String(task.status || '').toUpperCase());
const taskDeadlineAt = (task) => {
  const timestamp = Number(task.deadlineDueAtMs);
  if (timestamp) return timestamp;
  if (!task.dueDate) return 0;
  const date = new Date(`${String(task.dueDate).slice(0, 10)}T23:59:59`);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

function DepartmentsSection({ onNavigate }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [detailTab, setDetailTab] = useState(0);
  const [detailData, setDetailData] = useState({ teams: [], members: [], projects: [], tasks: [] });
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [actionAnchor, setActionAnchor] = useState(null);
  const [actionDepartment, setActionDepartment] = useState(null);
  const [confirmDepartment, setConfirmDepartment] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [formName, setFormName] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assignCandidates, setAssignCandidates] = useState([]);
  const [assignUserId, setAssignUserId] = useState('');
  const detailRequestRef = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/admin/departments');
      const departments = response.data.data || [];
      setData(departments);
      setSelected((current) => current
        ? departments.find((department) => Number(department.department_id) === Number(current.department_id)) || current
        : null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load departments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { detailRequestRef.current += 1; }, []);

  const openDetails = async (department) => {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;
    setSelected(department);
    setDetailTab(0);
    setDetailData({ teams: [], members: [], projects: [], tasks: [] });
    setDetailError('');
    setDetailLoading(true);

    const departmentId = Number(department.department_id);
    const results = await Promise.allSettled([
      api.get('/admin/teams'),
      api.get(`/admin/users?department_id=${departmentId}&limit=100`),
      api.get('/projects'),
      api.get('/tasks'),
    ]);

    const errors = [];
    const teams = results[0].status === 'fulfilled'
      ? (results[0].value.data.data || []).filter((team) => Number(team.department_id) === departmentId)
      : (errors.push(results[0].reason?.response?.data?.message || 'Unable to load department teams'), []);
    const members = results[1].status === 'fulfilled'
      ? (results[1].value.data.data?.users || [])
      : (errors.push(results[1].reason?.response?.data?.message || 'Unable to load department members'), []);
    const allProjects = results[2].status === 'fulfilled'
      ? (results[2].value.data.data || [])
      : (errors.push(results[2].reason?.response?.data?.message || 'Unable to load department projects'), []);
    const teamIds = new Set(teams.map((team) => Number(team.team_id)));
    const teamNames = new Set(teams.map((team) => team.team_name));
    const projects = allProjects.filter((project) =>
      teamIds.has(Number(project.team_id))
      || Number(project.manager_department_id) === departmentId
      || String(project.team || '').split(',').some((teamName) => teamNames.has(teamName.trim()))
    );
    const tasks = results[3].status === 'fulfilled'
      ? (results[3].value.data.data || [])
      : (errors.push(results[3].reason?.response?.data?.message || 'Unable to load department tasks'), []);

    if (requestId !== detailRequestRef.current) return;
    setDetailData({ teams, members, projects, tasks });
    setDetailError(errors.join('. '));
    setDetailLoading(false);
  };

  const filtered = useMemo(() => data.filter((department) => {
    const name = String(department.department_name || '').toLowerCase();
    const matchesSearch = !search || name.includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || String(department.status || '').toLowerCase() === statusFilter;
    return matchesSearch && matchesStatus;
  }), [data, search, statusFilter]);
  const pg = usePagination(filtered, 10);

  const openCreateForm = () => {
    setEditingDepartment(null);
    setFormName('');
    setFormError('');
    setFormOpen(true);
  };
  const openEditForm = (department) => {
    setEditingDepartment(department);
    setFormName(department.department_name || '');
    setFormError('');
    setFormOpen(true);
    setActionAnchor(null);
  };
  const saveDepartment = async (event) => {
    event.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = { department_name: formName.trim() };
      if (editingDepartment) {
        await api.put(`/admin/departments/${editingDepartment.department_id}`, payload);
      } else {
        await api.post('/admin/departments', payload);
      }
      setFormOpen(false);
      setSuccess(editingDepartment ? 'Department updated.' : 'Department created.');
      await load();
      if (editingDepartment && selected?.department_id === editingDepartment.department_id) {
        await openDetails({ ...selected, department_name: payload.department_name });
      }
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || 'Unable to save department.');
    } finally {
      setSaving(false);
    }
  };
  const changeDepartmentStatus = async (department) => {
    const nextStatus = String(department.status).toLowerCase() === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/departments/${department.department_id}/status`, { status: nextStatus });
      setConfirmDepartment(null);
      setSuccess(nextStatus === 'active' ? 'Department reactivated.' : 'Department archived.');
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update department status.');
    }
  };
  const openAssignDialog = async () => {
    setAssignError('');
    setAssignCandidates([]);
    setAssignUserId('');
    setAssignOpen(true);
    setAssignLoading(true);
    try {
      const response = await api.get('/admin/users?limit=100&status=active');
      const members = response.data.data?.users || [];
      const available = members.filter((member) => Number(member.department_id) !== Number(selected?.department_id));
      setAssignCandidates(available);
      setAssignUserId(String(available[0]?.id || ''));
    } catch (requestError) {
      setAssignError(requestError.response?.data?.message || 'Unable to load available members.');
    } finally {
      setAssignLoading(false);
    }
  };
  const assignMember = async (event) => {
    event.preventDefault();
    if (!selected || !assignUserId) return;
    setAssignError('');
    setSaving(true);
    try {
      await api.post(`/admin/departments/${selected.department_id}/members`, { user_id: Number(assignUserId) });
      setAssignOpen(false);
      setSuccess('Member assigned to department.');
      await load();
      const updatedDepartment = data.find((department) => Number(department.department_id) === Number(selected.department_id)) || selected;
      await openDetails(updatedDepartment);
    } catch (requestError) {
      setAssignError(requestError.response?.data?.message || 'Unable to assign member.');
    } finally {
      setSaving(false);
    }
  };

  const DepartmentIcon = selected ? departmentIconFor(selected.department_name) : Building2;
  const activeProjects = detailData.projects.filter(isActiveProject);
  const activeTasks = detailData.tasks.filter((task) =>
    isActiveTask(task) && detailData.projects.some((project) => Number(project.id) === Number(task.project?.id))
  );
  const overdueTasks = activeTasks.filter((task) => taskDeadlineAt(task) > 0 && taskDeadlineAt(task) < Date.now());
  const departmentManager = detailData.members.find((member) => String(member.role_name || '').toUpperCase() === 'MANAGER');

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Departments</h1>
          <p className="adm-page-desc">{data.length} departments in the organization</p>
        </div>
      </div>
      {error && <ErrorRow msg={error} />}
      {success && <Alert severity="success" onClose={() => setSuccess('')} sx={{ mb: 1.5 }}>{success}</Alert>}
      <div className="adm-card">
        <div className="adm-toolbar adm-department-toolbar">
          <div className="adm-search-wrap adm-department-search">
            <span className="adm-search-ico"><Search size={14} /></span>
            <input className="adm-input" aria-label="Search departments" placeholder="Search departments..." value={search} onChange={(event) => { setSearch(event.target.value); pg.setPage(1); }} />
            {search && <button className="adm-search-clear" aria-label="Clear department search" onClick={() => setSearch('')}><X size={12} /></button>}
          </div>
          <label className="adm-department-status-filter">
            <span>Status</span>
            <select className="adm-select" aria-label="Filter departments by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); pg.setPage(1); }}>
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <Button variant="contained" startIcon={<Plus size={15} />} onClick={openCreateForm}>
            Add Department
          </Button>
        </div>
        {loading ? <Spinner /> : (
          <div className="adm-table-scroll">
            <table className="adm-table adm-department-table">
              <thead><tr><th>#</th><th>Department</th><th>Teams</th><th>Members</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {pg.slice.length === 0 ? <tr><td colSpan={6}><Empty title="No departments found" desc="Try another search or status filter." /></td></tr> :
                  pg.slice.map((department, index) => {
                    const RowIcon = departmentIconFor(department.department_name);
                    return (
                      <tr
                        key={department.department_id}
                        className="adm-dept-row"
                        tabIndex={0}
                        aria-label={`View ${department.department_name} department details`}
                        onClick={() => openDetails(department)}
                        onKeyDown={(event) => {
                          if (event.target !== event.currentTarget) return;
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openDetails(department);
                          }
                        }}
                      >
                        <td className="adm-cell-muted">{(pg.page - 1) * pg.perPage + index + 1}</td>
                        <td>
                          <span className="adm-dept-name">
                            <span className="adm-dept-icon"><RowIcon size={16} /></span>
                            <span>{department.department_name}</span>
                            <ChevronRight className="adm-dept-chevron" size={16} />
                          </span>
                        </td>
                        <td><span className="adm-dept-pill">{department.team_count} {Number(department.team_count) === 1 ? 'team' : 'teams'}</span></td>
                        <td><span className="adm-dept-pill">{department.employee_count} {Number(department.employee_count) === 1 ? 'member' : 'members'}</span></td>
                        <td><StatusBadge status={department.status} /></td>
                        <td>
                          <IconButton
                            aria-label={`Actions for ${department.department_name}`}
                            size="small"
                            onClick={(event) => {
                              event.stopPropagation();
                              setActionAnchor(event.currentTarget);
                              setActionDepartment(department);
                            }}
                          >
                            <MoreVertical size={17} />
                          </IconButton>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} />
      </div>

      <Menu anchorEl={actionAnchor} open={Boolean(actionAnchor)} onClose={() => setActionAnchor(null)}>
        <MenuItem onClick={() => { const department = actionDepartment; setActionAnchor(null); if (department) openDetails(department); }}>
          <Eye size={16} style={{ marginRight: 9 }} />View Details
        </MenuItem>
        <MenuItem onClick={() => actionDepartment && openEditForm(actionDepartment)}>
          <Edit2 size={16} style={{ marginRight: 9 }} />Edit Department
        </MenuItem>
        <Divider />
        <MenuItem
          sx={{ color: String(actionDepartment?.status).toLowerCase() === 'active' ? 'error.main' : 'success.main' }}
          onClick={() => { setConfirmDepartment(actionDepartment); setActionAnchor(null); }}
        >
          <ToggleLeft size={16} style={{ marginRight: 9 }} />
          {String(actionDepartment?.status).toLowerCase() === 'active' ? 'Archive Department' : 'Reactivate Department'}
        </MenuItem>
      </Menu>

      <Drawer
        anchor="right"
        open={Boolean(selected)}
        onClose={() => { detailRequestRef.current += 1; setSelected(null); }}
        PaperProps={{ sx: { width: { xs: '100%', sm: 620, lg: 760 }, maxWidth: '100vw', bgcolor: 'background.paper' } }}
      >
        {selected && (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ p: { xs: 2, sm: 2.5 }, borderBottom: 1, borderColor: 'divider' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <Box className="adm-dept-icon adm-dept-icon-large"><DepartmentIcon size={20} /></Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6" fontWeight={750} noWrap>{selected.department_name}</Typography>
                    <StatusBadge status={selected.status} />
                  </Box>
                </Stack>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Button size="small" variant="outlined" startIcon={<Edit2 size={14} />} onClick={() => openEditForm(selected)}>Edit</Button>
                  <IconButton aria-label="Close department details" onClick={() => setSelected(null)} size="small"><X size={18} /></IconButton>
                </Stack>
              </Stack>
              <Grid container spacing={1} sx={{ mt: 1.5 }}>
                {[
                  { label: 'Total Teams', value: detailData.teams.length, icon: Users },
                  { label: 'Total Members', value: detailData.members.length, icon: UserRound },
                  { label: 'Active Projects', value: activeProjects.length, icon: FolderOpen },
                ].map(({ label, value, icon: Icon }) => (
                  <Grid item xs={4} key={label}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                      <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                        <Stack direction="row" alignItems="center" spacing={0.75}>
                          <Icon size={15} color="#356FAF" />
                          <Typography variant="caption" color="text.secondary">{label}</Typography>
                        </Stack>
                        <Typography variant="h6" fontWeight={750} sx={{ mt: 0.5 }}>{value}</Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Box>
            <Tabs value={detailTab} onChange={(_event, value) => setDetailTab(value)} variant="scrollable" scrollButtons="auto" aria-label="Department details tabs" sx={{ px: { xs: 1, sm: 2 }, borderBottom: 1, borderColor: 'divider' }}>
              <Tab label="Overview" />
              <Tab label={`Teams (${detailData.teams.length})`} />
              <Tab label={`Members (${detailData.members.length})`} />
              <Tab label="Projects & Tasks" />
            </Tabs>
            <Box sx={{ p: { xs: 2, sm: 2.5 }, overflowY: 'auto', flex: 1 }}>
              {detailLoading ? <Spinner text="Loading department detailsâ€¦" /> : (
                <>
                  {detailError && <Alert severity="error" sx={{ mb: 2 }}>{detailError}</Alert>}
                  {detailTab === 0 && (
                    <Stack spacing={2}>
                      <Card variant="outlined"><CardContent>
                        <Typography variant="subtitle2" fontWeight={750} gutterBottom>About this department</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {selected.description || 'No description is stored for this department.'}
                        </Typography>
                        <Divider sx={{ my: 1.5 }} />
                        <Grid container spacing={2}>
                          <Grid item xs={12} sm={6}>
                            <Typography variant="caption" color="text.secondary">Department head / manager</Typography>
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.75 }}>
                              <Avatar sx={{ width: 32, height: 32, bgcolor: '#E8EEFF', color: '#3454D1', fontSize: 11, fontWeight: 700 }}>
                                {departmentManager ? personInitials(departmentManager) : <Users size={15} />}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" fontWeight={650}>{departmentManager ? `${departmentManager.first_name} ${departmentManager.last_name || ''}`.trim() : 'Not assigned'}</Typography>
                                {departmentManager?.email && <Typography variant="caption" color="text.secondary">{departmentManager.email}</Typography>}
                              </Box>
                            </Stack>
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <Typography variant="caption" color="text.secondary">Created</Typography>
                            <Typography variant="body2" sx={{ mt: 1 }}>{selected.created_at ? fmtDate(selected.created_at) : 'Not recorded'}</Typography>
                          </Grid>
                        </Grid>
                      </CardContent></Card>
                      <Card variant="outlined"><CardContent>
                        <Typography variant="subtitle2" fontWeight={750} gutterBottom>Activity summary</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {detailData.teams.length} teams, {detailData.members.length} members, {activeProjects.length} active projects, and {activeTasks.length} active tasks.
                          {overdueTasks.length > 0 ? ` ${overdueTasks.length} ${overdueTasks.length === 1 ? 'task is' : 'tasks are'} past deadline.` : ' No active tasks are past deadline.'}
                        </Typography>
                      </CardContent></Card>
                    </Stack>
                  )}
                  {detailTab === 1 && (
                    <Stack spacing={1.25}>
                      {detailData.teams.length ? detailData.teams.map((team) => (
                        <Card variant="outlined" key={team.team_id}>
                          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
                              <Box>
                                <Typography variant="body2" fontWeight={700}>{team.team_name}</Typography>
                                <Typography variant="caption" color="text.secondary">Lead: {team.team_lead_name || 'Not assigned'} Â· {team.employee_count} members</Typography>
                              </Box>
                              <Button size="small" endIcon={<ChevronRight size={14} />} onClick={() => { setSelected(null); onNavigate?.('teams'); }}>View team</Button>
                            </Stack>
                          </CardContent>
                        </Card>
                      )) : (
                        <Empty title="No teams assigned yet" desc="This department does not have any teams yet." icon={Users} />
                      )}
                      {!detailData.teams.length && <Button variant="outlined" onClick={() => { setSelected(null); onNavigate?.('teams'); }}>Open Teams</Button>}
                    </Stack>
                  )}
                  {detailTab === 2 && (
                    <Stack spacing={1.25}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="subtitle2" fontWeight={750}>Department members</Typography>
                        <Button size="small" variant="contained" startIcon={<UserPlus size={15} />} onClick={openAssignDialog}>Assign Member</Button>
                      </Stack>
                      {detailData.members.length ? detailData.members.map((member) => (
                        <Card variant="outlined" key={member.id}>
                          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                            <Stack direction="row" spacing={1.25} alignItems="center">
                              <Avatar sx={{ width: 35, height: 35, bgcolor: '#DCEFEA', color: '#356FAF', fontSize: 11, fontWeight: 700 }}>{personInitials(member)}</Avatar>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography variant="body2" fontWeight={700} noWrap>{`${member.first_name || ''} ${member.last_name || ''}`.trim()}</Typography>
                                <Typography variant="caption" color="text.secondary">{String(member.role_name || 'Member').replace(/_/g, ' ')}</Typography>
                              </Box>
                              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                                <Mail size={14} color="#64748B" />
                                <Typography variant="caption" color="text.secondary" noWrap>{member.email}</Typography>
                              </Stack>
                            </Stack>
                          </CardContent>
                        </Card>
                      )) : (
                        <Empty title="No members assigned yet" desc="Assign an active user to this department to get started." />
                      )}
                      {!detailData.members.length && <Button variant="contained" startIcon={<UserPlus size={15} />} onClick={openAssignDialog}>Assign Member</Button>}
                    </Stack>
                  )}
                  {detailTab === 3 && (
                    <Stack spacing={1.25}>
                      {activeProjects.length ? activeProjects.map((project) => {
                        const projectTasks = activeTasks.filter((task) => Number(task.project?.id) === Number(project.id));
                        return (
                          <Card variant="outlined" key={project.id}>
                            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography variant="body2" fontWeight={700} noWrap>{project.name}</Typography>
                                  <Typography variant="caption" color="text.secondary">{projectTasks.length} active tasks Â· {project.due_date ? `Due ${fmtDate(project.due_date)}` : 'No project deadline'}</Typography>
                                </Box>
                                <ProjectStatusBadge status={project.status} />
                              </Stack>
                              <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                                <LinearProgress variant="determinate" value={clamp(Number(project.progress) || 0, 0, 100)} sx={{ flex: 1, height: 5, borderRadius: 4 }} />
                                <Typography variant="caption" color="text.secondary">{Number(project.progress) || 0}%</Typography>
                              </Stack>
                              {projectTasks.map((task) => {
                                const dueAt = taskDeadlineAt(task);
                                const isOverdue = dueAt > 0 && dueAt < Date.now();
                                return (
                                  <Stack key={`${task.id}-${task.assignmentId || ''}`} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mt: 1.25, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography variant="body2" noWrap>{task.title}</Typography>
                                      <Typography variant="caption" color={isOverdue ? 'error.main' : 'text.secondary'}>
                                        {task.dueDate ? `Deadline ${fmtDate(task.dueDate)}` : 'No deadline set'}{isOverdue ? ' Â· Overdue' : ''}
                                      </Typography>
                                    </Box>
                                    <TaskStatusBadge status={task.status} />
                                  </Stack>
                                );
                              })}
                            </CardContent>
                          </Card>
                        );
                      }) : (
                        <Empty title="No active projects linked" desc="Projects assigned to this departmentâ€™s teams appear here." icon={FolderOpen} />
                      )}
                    </Stack>
                  )}
                </>
              )}
            </Box>
          </Box>
        )}
      </Drawer>

      <Dialog open={formOpen} onClose={() => !saving && setFormOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{editingDepartment ? 'Edit Department' : 'Add Department'}</DialogTitle>
        <form onSubmit={saveDepartment}>
          <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField autoFocus required fullWidth label="Department name" value={formName} onChange={(event) => setFormName(event.target.value)} inputProps={{ maxLength: 100 }} />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button type="button" color="inherit" variant="outlined" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !formName.trim()}>{saving ? 'Savingâ€¦' : editingDepartment ? 'Save changes' : 'Add Department'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(confirmDepartment)} onClose={() => setConfirmDepartment(null)} fullWidth maxWidth="xs">
        <DialogTitle>{String(confirmDepartment?.status).toLowerCase() === 'active' ? 'Archive department?' : 'Reactivate department?'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {String(confirmDepartment?.status).toLowerCase() === 'active'
              ? `${confirmDepartment?.department_name} will be marked inactive. Its teams and members will remain unchanged.`
              : `${confirmDepartment?.department_name} will become active again.`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" color="inherit" onClick={() => setConfirmDepartment(null)}>Cancel</Button>
          <Button variant="contained" color={String(confirmDepartment?.status).toLowerCase() === 'active' ? 'error' : 'primary'} onClick={() => confirmDepartment && changeDepartmentStatus(confirmDepartment)}>
            {String(confirmDepartment?.status).toLowerCase() === 'active' ? 'Archive' : 'Reactivate'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={assignOpen} onClose={() => !saving && setAssignOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Assign a department member</DialogTitle>
        <form onSubmit={assignMember}>
          <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
            {assignError && <Alert severity="error">{assignError}</Alert>}
            {!assignLoading && assignCandidates.some((member) => member.department_id) && (
              <Alert severity="info">
                Assigning someone from another department moves them here and clears a team assignment that belongs to the previous department.
              </Alert>
            )}
            {assignLoading ? <Spinner text="Loading active usersâ€¦" /> : assignCandidates.length ? (
              <TextField select fullWidth label="Active user" value={assignUserId} onChange={(event) => setAssignUserId(event.target.value)}>
                {assignCandidates.map((member) => (
                  <MenuItem key={member.id} value={String(member.id)}>
                    {`${member.first_name} ${member.last_name || ''}`.trim()} â€” {member.email} ({String(member.role_name || 'Member').replace(/_/g, ' ')}{member.department_name ? `, currently in ${member.department_name}` : ''})
                  </MenuItem>
                ))}
              </TextField>
            ) : <Alert severity="info">There are no active users available to assign.</Alert>}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button type="button" variant="outlined" color="inherit" disabled={saving} onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || assignLoading || !assignUserId}>Assign Member</Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   6. TEAMS PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function TeamsSection() {
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [search, setSearch]   = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/admin/teams');
      setData(res.data.data || []);
    } catch (e) {
      setData([]);
      setError(e.response?.data?.message || 'Unable to load teams');
    }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => data.filter(t =>
    !search || (t.team_name || t.name || '').toLowerCase().includes(search.toLowerCase())
  ), [data, search]);
  const pg = usePagination(filtered, 10);

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Teams</h1>
          <p className="adm-page-desc">{data.length} teams across all departments</p>
        </div>
      </div>
      {error && <ErrorRow msg={error} />}
      <div className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-search-wrap" style={{ flex: '1 1 220px', maxWidth: 300 }}>
            <span className="adm-search-ico"><Search size={14} /></span>
            <input className="adm-input" placeholder="Search teamsâ€¦" value={search} onChange={e => { setSearch(e.target.value); pg.setPage(1); }} />
            {search && <button className="adm-search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
          </div>
        </div>
        {loading ? <Spinner /> : (
          <div className="adm-table-scroll">
            <table className="adm-table" style={{ minWidth: 820 }}>
              <thead><tr><th>#</th><th>Team</th><th>Code</th><th>Department</th><th>Manager</th><th>Team Lead</th><th>Employees</th><th>Status</th></tr></thead>
              <tbody>
                {pg.slice.length === 0 ? <tr><td colSpan={8}><Empty title="No teams found" /></td></tr> :
                  pg.slice.map((t, i) => (
                    <tr key={t.team_id}>
                      <td className="adm-cell-muted">{(pg.page - 1) * pg.perPage + i + 1}</td>
                      <td style={{ fontWeight: 650, color: 'var(--c-slate-900)' }}>{t.team_name}</td>
                      <td><code style={{ fontSize: 11, background: 'var(--c-slate-100)', padding: '2px 6px', borderRadius: 4 }}>{t.team_code || 'â€”'}</code></td>
                      <td className="adm-cell-soft">{t.department_name || 'â€”'}</td>
                      <td className="adm-cell-soft">{t.manager_name || 'â€”'}</td>
                      <td className="adm-cell-soft">{t.team_lead_name || 'â€”'}</td>
                      <td>{t.employee_count}</td>
                      <td><StatusBadge status={t.status} /></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} />
      </div>
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   7. PROJECTS PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function ProjectsSection() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createError, setCreateError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch]   = useState('');
  const [statusF, setStatusF] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [managerOptions, setManagerOptions] = useState([]);
  const [managerId, setManagerId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectCode, setProjectCode] = useState('');
  const [description, setDescription] = useState('');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/projects');
      setData(res.data.data || []);
    } catch (e) {
      setData([]);
      setError(e.response?.data?.message || 'Unable to load projects');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openCreateDialog = async () => {
    setCreateError('');
    setSuccess('');
    setManagerOptions([]);
    setManagerId('');
    setDialogOpen(true);
    setLoadingOptions(true);
    try {
      const response = await api.get('/project-assignments/options');
      const managers = response.data.data?.managers || [];
      setManagerOptions(managers);
      setManagerId((current) =>
        managers.some((manager) => String(manager.user_id) === current)
          ? current
          : String(managers[0]?.user_id || '')
      );
    } catch (requestError) {
      setCreateError(requestError.response?.data?.message || 'Unable to load active managers.');
    } finally {
      setLoadingOptions(false);
    }
  };

  const createProject = async (event) => {
    event.preventDefault();
    setCreateError('');
    setSaving(true);
    try {
      const response = await api.post('/projects', {
        project_name: projectName.trim(),
        project_code: projectCode.trim() || undefined,
        description:  description.trim() || undefined,
        manager_id:   Number(managerId) || undefined,
        status:       'planning',
      });
      setDialogOpen(false);
      setProjectName('');
      setProjectCode('');
      setDescription('');
      setSuccess(response.data.message || 'Project created successfully.');
      await load();
    } catch (requestError) {
      setCreateError(requestError.response?.data?.message || 'Unable to create the project.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => data.filter(p =>
    (!search || `${p.project_name || p.name || ''} ${p.manager_name || p.owner || ''} ${p.project_code || ''}`.toLowerCase().includes(search.toLowerCase())) &&
    (!statusF || String(p.status || '').toLowerCase() === statusF)
  ), [data, search, statusF]);
  const pg = usePagination(filtered, 10);

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Projects</h1>
          <p className="adm-page-desc">{data.length} projects in the portfolio</p>
        </div>
        <div className="adm-page-actions">
          <Button variant="contained" startIcon={<Plus size={15} />} onClick={openCreateDialog}>
            Create project
          </Button>
        </div>
      </div>
      {error && <ErrorRow msg={error} />}
      {success && <div className="adm-alert adm-alert-success" role="status">{success}</div>}
      <div className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-search-wrap" style={{ flex: '1 1 220px', maxWidth: 300 }}>
            <span className="adm-search-ico"><Search size={14} /></span>
            <input className="adm-input" placeholder="Search projectsâ€¦" value={search} onChange={e => { setSearch(e.target.value); pg.setPage(1); }} />
            {search && <button className="adm-search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
          </div>
          <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={statusF} onChange={e => { setStatusF(e.target.value); pg.setPage(1); }}>
            <option value="">All statuses</option>
            <option value="planning">Planning</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On Hold</option>
          </select>
        </div>
        <div className="adm-table-scroll">
          <table className="adm-table" style={{ minWidth: 860 }}>
            <thead><tr><th>#</th><th>Project</th><th>Owner</th><th>Team</th><th>Progress</th><th>Due Date</th><th>Status</th><th>Tasks</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8}><Spinner /></td></tr> :
                pg.slice.length === 0 ? <tr><td colSpan={8}><Empty title="No projects found" /></td></tr> :
                pg.slice.map((p, i) => (
                  <tr key={p.project_id || p.id}>
                    <td className="adm-cell-muted">{(pg.page - 1) * pg.perPage + i + 1}</td>
                    <td style={{ fontWeight: 650, color: 'var(--c-slate-900)', minWidth: 180 }}>{p.project_name || p.name}</td>
                    <td className="adm-cell-soft">{p.manager_name || p.owner || '—'}</td>
                    <td className="adm-cell-soft">{p.team_name || p.team || '—'}</td>
                    <td style={{ minWidth: 130 }}><ProgressBar value={p.progress} /></td>
                    <td className="adm-cell-muted" style={{ whiteSpace: 'nowrap' }}>{fmtDate(p.deadline || p.due_date)}</td>
                    <td><ProjectStatusBadge status={p.status} /></td>
                    <td>{p.total_tasks || p.task_count || 0}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pg} />
      </div>
      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="sm" aria-labelledby="create-project-title">
        <DialogTitle id="create-project-title" sx={{ pb: 1 }}>
          <Typography variant="h6" fontWeight={700}>Create project</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Projects need an active manager. You can assign team leads after creation.
          </Typography>
        </DialogTitle>
        <form onSubmit={createProject}>
          <DialogContent dividers sx={{ display: 'grid', gap: 2, py: 2.5 }}>
            {createError && <ErrorRow msg={createError} />}
            {managerOptions.length === 0 && !loadingOptions && !createError && (
              <Alert severity="warning">Add or activate a manager before creating a project.</Alert>
            )}
            <TextField
              select
              required
              fullWidth
              size="small"
              label="Assign manager"
              value={managerId}
              onChange={(event) => setManagerId(event.target.value)}
              disabled={loadingOptions || !managerOptions.length}
            >
              <MenuItem value="">Select an active manager</MenuItem>
              {managerOptions.map((manager) => (
                <MenuItem key={manager.user_id} value={String(manager.user_id)}>
                  {`${manager.first_name} ${manager.last_name || ''}`.trim()} â€” {manager.email}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              required
              fullWidth
              size="small"
              label="Project name"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              inputProps={{ maxLength: 200 }}
            />
            <TextField
              fullWidth
              size="small"
              label="Project code (optional)"
              value={projectCode}
              onChange={(event) => setProjectCode(event.target.value)}
              inputProps={{ maxLength: 50 }}
            />
            <TextField
              fullWidth
              multiline
              minRows={3}
              size="small"
              label="Description (optional)"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button type="button" variant="outlined" color="inherit" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving || loadingOptions || !managerOptions.length || !managerId || !projectName.trim()}
            >
              {saving ? 'Creatingâ€¦' : 'Create and assign'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   8. TASK MANAGEMENT PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
const BOARD_COLUMNS = [
  { key: 'todo',        label: 'To Do',       color: 'var(--c-slate-400)' },
  { key: 'in_progress', label: 'In Progress',  color: 'var(--c-blue-500)' },
  { key: 'submitted',   label: 'Submitted',    color: 'var(--c-teal-600)' },
  { key: 'approved',    label: 'Approved',     color: 'var(--c-green-600)' },
];

function TasksSection() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view,    setView]    = useState('list'); // 'list' | 'board'
  const [search,  setSearch]  = useState('');
  const [statusF, setStatusF] = useState('');
  const [prioF,   setPrioF]   = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/tasks');
      setTasks((res.data.data || []).map(task => ({
        ...task,
        status: rk(task.status),
        priority: rk(task.priority),
        assigneeName: task.assignee?.name || 'Unassigned',
        projectName: task.project?.title || 'â€”',
      })));
    } catch (e) {
      setTasks([]);
      setError(e.response?.data?.message || 'Unable to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => tasks.filter(t =>
    (!search  || t.title.toLowerCase().includes(search.toLowerCase()) || t.assigneeName.toLowerCase().includes(search.toLowerCase())) &&
    (!statusF || t.status === statusF) &&
    (!prioF   || t.priority === prioF)
  ), [tasks, search, statusF, prioF]);
  const pg = usePagination(filtered, 10);

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Task Management</h1>
          <p className="adm-page-desc">{tasks.length} tasks across all projects</p>
        </div>
        <div className="adm-page-actions">
          <div className="adm-view-toggle">
            <button className={`adm-view-toggle-btn${view === 'list'  ? ' active' : ''}`} onClick={() => setView('list')}  title="List view" aria-label="List view"><List size={14} /></button>
            <button className={`adm-view-toggle-btn${view === 'board' ? ' active' : ''}`} onClick={() => setView('board')} title="Board view" aria-label="Board view"><Columns size={14} /></button>
          </div>
        </div>
      </div>
      {error && <ErrorRow msg={error} />}

      {view === 'list' ? (
        <div className="adm-card">
          <div className="adm-toolbar">
            <div className="adm-search-wrap" style={{ flex: '1 1 220px', maxWidth: 300 }}>
              <span className="adm-search-ico"><Search size={14} /></span>
              <input className="adm-input" placeholder="Search tasks or assigneeâ€¦" value={search} onChange={e => { setSearch(e.target.value); pg.setPage(1); }} />
              {search && <button className="adm-search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
            </div>
            <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={statusF} onChange={e => { setStatusF(e.target.value); pg.setPage(1); }}>
              <option value="">All statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="revision_requested">Revision</option>
              <option value="on_hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={prioF} onChange={e => { setPrioF(e.target.value); pg.setPage(1); }}>
              <option value="">All priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="adm-table-scroll">
            <table className="adm-table" style={{ minWidth: 900 }}>
              <thead><tr><th>#</th><th>Task</th><th>Assignee</th><th>Project</th><th>Priority</th><th>Due Date</th><th>Status</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7}><Spinner /></td></tr> :
                  pg.slice.length === 0 ? <tr><td colSpan={7}><Empty title="No tasks found" /></td></tr> :
                  pg.slice.map((t, i) => (
                    <tr key={t.id}>
                      <td className="adm-cell-muted">{(pg.page - 1) * pg.perPage + i + 1}</td>
                      <td style={{ fontWeight: 600, color: 'var(--c-slate-900)', minWidth: 200 }}>{t.title}</td>
                      <td>
                        <div className="adm-cell-person">
                          <span className="adm-avatar adm-avatar-t">{initials(t.assigneeName)}</span>
                          <span className="adm-cell-name">{t.assigneeName}</span>
                        </div>
                      </td>
                      <td className="adm-cell-soft">{t.projectName}</td>
                      <td><PriorityBadge priority={t.priority} /></td>
                      <td className="adm-cell-muted" style={{ whiteSpace: 'nowrap' }}>{fmtDate(t.dueDate)}</td>
                      <td><TaskStatusBadge status={t.status} /></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pg} />
        </div>
      ) : (
        /* Board view */
        <div className="adm-board">
          {BOARD_COLUMNS.map(col => {
            const colTasks = tasks.filter(t => t.status === col.key);
            return (
              <div key={col.key} className="adm-board-col">
                <div className="adm-board-col-head">
                  <span className="adm-board-col-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: col.color, display: 'inline-block' }} />
                    {col.label}
                  </span>
                  <span className="adm-board-count">{colTasks.length}</span>
                </div>
                {colTasks.length === 0 ? (
                  <div style={{ padding: '20px 8px', textAlign: 'center', color: 'var(--text-soft)', fontSize: 11 }}>No tasks</div>
                ) : colTasks.map(t => (
                  <div key={t.id} className="adm-task-card">
                    <div className="adm-task-card-title">{t.title}</div>
                    <PriorityBadge priority={t.priority} />
                    <div className="adm-task-card-meta">
                      <span className="adm-task-card-date">
                        <div className="adm-cell-person" style={{ gap: 5 }}>
                          <span className="adm-avatar adm-avatar-t" style={{ width: 22, height: 22, fontSize: 9 }}>{initials(t.assigneeName)}</span>
                          <span style={{ fontSize: 11, color: 'var(--text-mid)' }}>{t.assigneeName.split(' ')[0]}</span>
                        </div>
                      </span>
                      <span className="adm-task-card-date">{fmtDate(t.dueDate)}</span>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   9. PRODUCTIVITY PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function ProductivitySection() {
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [roleF,   setRoleF]   = useState('');
  const [search,  setSearch]  = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = new URLSearchParams({ ...(roleF && { role: roleF }) });
      const res = await api.get(`/admin/productivity?${p}`);
      setData(res.data.data || []);
    } catch (e) {
      setData([]);
      setError(e.response?.data?.message || 'Unable to load productivity data');
    }
    finally { setLoading(false); }
  }, [roleF]);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => data.filter(p =>
    !search || (p.name || '').toLowerCase().includes(search.toLowerCase())
  ), [data, search]);
  const pg = usePagination(filtered, 10);

  /* summary */
  const scoredUsers = data.filter(p => (p.score ?? p.productivity_score) !== null && (p.score ?? p.productivity_score) !== undefined);
  const avgScore = scoredUsers.length
    ? Math.round(scoredUsers.reduce((sum, p) => sum + Number(p.score ?? p.productivity_score), 0) / scoredUsers.length)
    : null;
  const totalOverdue = data.reduce((a, p) => a + (Number(p.tasks_overdue) || 0), 0);
  const topPerformer = [...scoredUsers].sort((a, b) =>
    Number(b.score ?? b.productivity_score) - Number(a.score ?? a.productivity_score)
  )[0];

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Productivity Report</h1>
          <p className="adm-page-desc">Task completion rates, workload and performance metrics</p>
        </div>
      </div>
      {error && <ErrorRow msg={error} />}

      {/* Summary strip */}
      <div className="adm-grid-3" style={{ marginBottom: 16 }}>
        {[
          { label: 'Average Score', value: avgScore === null ? 'â€”' : `${avgScore}%`, icon: TrendingUp, color: 'adm-si-blue' },
          { label: 'Total Overdue',  value: totalOverdue,  icon: AlertCircle, color: 'adm-si-red'  },
          { label: 'Top Performer',  value: topPerformer?.name || 'â€”', icon: CheckCircle2, color: 'adm-si-green', small: true },
        ].map(({ label, value, icon: Icon, color, small }) => (
          <div key={label} className="adm-stat">
            <div className="adm-stat-top">
              <span className="adm-stat-label">{label}</span>
              <span className={`adm-stat-icon ${color}`}><Icon size={16} /></span>
            </div>
            <div className={small ? '' : 'adm-stat-value'} style={small ? { fontSize: 16, fontWeight: 700, color: 'var(--c-slate-900)', marginTop: 2 } : {}}>{value}</div>
          </div>
        ))}
      </div>

      <div className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-search-wrap" style={{ flex: '1 1 220px', maxWidth: 280 }}>
            <span className="adm-search-ico"><Search size={14} /></span>
            <input className="adm-input" placeholder="Search employeeâ€¦" value={search} onChange={e => { setSearch(e.target.value); pg.setPage(1); }} />
            {search && <button className="adm-search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
          </div>
          <select className="adm-select" style={{ width: 'auto', height: 34, flex: '0 0 auto' }} value={roleF} onChange={e => { setRoleF(e.target.value); pg.setPage(1); }}>
            <option value="">All roles</option>
            <option value="MANAGER">Manager</option>
            <option value="TEAM_LEAD">Team Lead</option>
            <option value="EMPLOYEE">Employee</option>
          </select>
        </div>
        {loading ? <Spinner /> : (
          <div className="adm-table-scroll">
            <table className="adm-table" style={{ minWidth: 920 }}>
              <thead><tr><th>#</th><th>Employee</th><th>Role</th><th>Dept</th><th>Assigned</th><th>Completed</th><th>Pending</th><th>Overdue</th><th>Avg Rating</th><th style={{ minWidth: 160 }}>Score</th></tr></thead>
              <tbody>
                {pg.slice.length === 0 ? <tr><td colSpan={10}><Empty title="No data" /></td></tr> :
                  pg.slice.map((p, i) => {
                    const score = p.score ?? p.productivity_score;
                    return (
                      <tr key={p.project_id || p.id}>
                        <td className="adm-cell-muted">{(pg.page - 1) * pg.perPage + i + 1}</td>
                        <td>
                          <div className="adm-cell-person">
                            <span className={`adm-avatar ${avatarClass(p.role_name || p.role)}`}>{initials(p.name)}</span>
                            <span>
                              <div className="adm-cell-name">{p.project_name || p.name}</div>
                              <div className="adm-cell-sub">{p.employee_code}</div>
                            </span>
                          </div>
                        </td>
                        <td><RoleBadge role={p.role_name || p.role} /></td>
                        <td className="adm-cell-soft">{p.department_name || p.dept || 'â€”'}</td>
                        <td>{p.tasks_assigned || 0}</td>
                        <td style={{ color: 'var(--c-green-600)', fontWeight: 650 }}>{p.tasks_completed || 0}</td>
                        <td style={{ color: 'var(--c-amber-600)' }}>{p.tasks_pending || 0}</td>
                        <td style={{ color: 'var(--c-red-600)' }}>{p.tasks_overdue || 0}</td>
                        <td>{p.avg_rating ? <span style={{ fontWeight: 600 }}>{p.avg_rating}<span style={{ color: 'var(--text-soft)', fontWeight: 400 }}>/5</span></span> : 'â€”'}</td>
                        <td>{score !== null && score !== undefined ? <ProgressBar value={score} /> : <span className="adm-text-xs">â€”</span>}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} />
      </div>
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   10. SETTINGS PAGE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function SettingsSection({ currentUser }) {
  const accountRows = [
    ['Employee ID', currentUser?.employeeCode || currentUser?.employee_code || 'â€”'],
    ['Name', currentUser?.name || 'â€”'],
    ['Email', currentUser?.email || 'â€”'],
    ['Role', currentUser?.role || 'â€”'],
  ];

  return (
    <>
      <div className="adm-page-head">
        <div className="adm-page-head-left">
          <h1 className="adm-page-title">Account</h1>
          <p className="adm-page-desc">Details for the currently signed-in account.</p>
        </div>
      </div>
      <div className="adm-settings-section">
        <div className="adm-settings-section-head">
          <div className="adm-settings-section-title">Profile</div>
          <div className="adm-settings-section-desc">Account data from the authenticated session.</div>
        </div>
        <div className="adm-settings-section-body">
          {accountRows.map(([label, value]) => (
            <div className="adm-settings-row" key={label}>
              <div className="adm-settings-row-label">{label}</div>
              <div className="adm-settings-row-desc">{value}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   ROOT COMPONENT
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
const NAV_ITEMS = [
  { id: 'dashboard',   label: 'Dashboard',         icon: LayoutDashboard, group: 'main' },
  { id: 'employees',   label: 'All People',         icon: Users,           group: 'people' },
  { id: 'managers',    label: 'Managers',           icon: Briefcase,       group: 'people' },
  { id: 'team_leads',  label: 'Team Leads',         icon: UserCheck,       group: 'people' },
  { id: 'departments', label: 'Departments',        icon: Building2,       group: 'org' },
  { id: 'teams',       label: 'Teams',              icon: UsersRound,      group: 'org' },
  { id: 'projects',    label: 'Projects',           icon: FolderOpen,      group: 'work' },
  { id: 'tasks',       label: 'Task Management',    icon: ClipboardList,   group: 'work' },
  { id: 'sla',         label: 'SLA & Deadlines',    icon: Clock,           group: 'work' },
  { id: 'productivity',label: 'Productivity',       icon: BarChart3,       group: 'work' },
  { id: 'calendar',    label: 'Calendar',           icon: CalendarDays,    group: 'work' },
  { id: 'settings',    label: 'My Account',          icon: Settings,        group: 'system' },
];
const GROUPS = [
  { id: 'main',   label: null },
  { id: 'people', label: 'People' },
  { id: 'org',    label: 'Organisation' },
  { id: 'work',   label: 'Work' },
  { id: 'system', label: 'System' },
];
const PAGE_TITLES = {
  dashboard:   'Dashboard',
  employees:   'People',
  managers:    'Managers',
  team_leads:  'Team Leads',
  departments: 'Departments',
  teams:       'Teams',
  projects:    'Projects',
  tasks:       'Task Management',
  sla:         'SLA & Deadlines',
  productivity:'Productivity',
  calendar:    'Calendar',
  settings:    'My Account',
};

export default function AdminDashboardPage({ currentUser, onLogout }) {
  const [view, setView] = useState('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);
  const [widgets, setWidgets] = useState({
    organization: true,
    work: true,
    combo: true,
    projects: true,
    activity: true,
    taskStatus: true,
    schedule: true,
  });
  const [activityPeriod, setActivityPeriod] = useState('all');
  const [widgetMenuAnchor, setWidgetMenuAnchor] = useState(null);
  const [filterMenuAnchor, setFilterMenuAnchor] = useState(null);
  const widgetOptions = [
    ['organization', 'Organization overview'],
    ['work', 'Weekly trends'],
    ['combo', 'Task activity chart'],
    ['projects', 'Project highlights'],
    ['activity', 'Recent activity'],
    ['taskStatus', 'Task status overview'],
    ['schedule', 'Upcoming deadlines'],
  ];
  const activityPeriods = [
    ['all', 'All time'],
    ['7d', 'Last 7 days'],
    ['30d', 'Last 30 days'],
    ['month', 'This month'],
  ];
  const headerActions = view === 'dashboard' ? (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <Button
        variant="contained"
        size="small"
        startIcon={<Plus size={15} />}
        onClick={(event) => setWidgetMenuAnchor(event.currentTarget)}
        sx={{ whiteSpace: 'nowrap', px: { xs: 1, sm: 1.5 } }}
      >
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Add Widget</Box>
      </Button>
      <Menu anchorEl={widgetMenuAnchor} open={Boolean(widgetMenuAnchor)} onClose={() => setWidgetMenuAnchor(null)}>
        {widgetOptions.map(([id, label]) => (
          <MenuItem key={id} onClick={() => setWidgets((current) => ({ ...current, [id]: !current[id] }))}>
            <Checkbox size="small" checked={widgets[id]} sx={{ p: 0.5, mr: 1, pointerEvents: 'none' }} />
            <Typography variant="body2">{label}</Typography>
          </MenuItem>
        ))}
      </Menu>
      <Button
        variant="outlined"
        size="small"
        startIcon={<Filter size={15} />}
        onClick={(event) => setFilterMenuAnchor(event.currentTarget)}
        sx={{ whiteSpace: 'nowrap', px: { xs: 1, sm: 1.5 } }}
      >
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Filter</Box>
      </Button>
      <Menu anchorEl={filterMenuAnchor} open={Boolean(filterMenuAnchor)} onClose={() => setFilterMenuAnchor(null)}>
        {activityPeriods.map(([value, label]) => (
          <MenuItem
            key={value}
            selected={activityPeriod === value}
            onClick={() => {
              setActivityPeriod(value);
              setFilterMenuAnchor(null);
            }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </Stack>
  ) : null;

  return (
    <DashboardShell
      currentUser={currentUser}
      onLogout={onLogout}
      title={PAGE_TITLES[view]}
      subtitle="Organization, people, projects, and work overview"
      navItems={NAV_ITEMS}
      navGroups={GROUPS}
      activeItem={view}
      onNavigate={setView}
      headerActions={headerActions}
      onRefresh={() => setRefreshKey((key) => key + 1)}
    >
      <Box component="main" sx={{ width: 'min(100%, 1600px)', mx: 'auto', p: { xs: 2, md: 3 } }}>
        {view === 'dashboard'    && <DashboardSection key={refreshKey} widgets={widgets} activityPeriod={activityPeriod} />}
        {view === 'employees'    && <EmployeesSection key={refreshKey} title="All People" desc="Accounts across the organization" />}
        {view === 'managers'     && <EmployeesSection key={refreshKey} fixedRole="MANAGER" />}
        {view === 'team_leads'   && <EmployeesSection key={refreshKey} fixedRole="TEAM_LEAD" />}
        {view === 'departments'  && <DepartmentsSection key={refreshKey} onNavigate={setView} />}
        {view === 'teams'        && <TeamsSection key={refreshKey} />}
        {view === 'projects'     && <ProjectsSection key={refreshKey} />}
        {view === 'tasks'        && <TaskBoard key={refreshKey} currentUser={currentUser} embedded />}
        {view === 'sla'          && <SlaReports key={refreshKey} />}
        {view === 'productivity' && <ProductivitySection key={refreshKey} />}
        {view === 'calendar'    && <CalendarSection key={refreshKey} currentUser={currentUser} />}
        {view === 'settings'     && <SettingsSection key={refreshKey} currentUser={currentUser} />}
      </Box>
    </DashboardShell>
  );
}


