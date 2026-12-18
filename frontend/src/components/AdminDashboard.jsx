import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import api from '../api/client';

const ROLE_LABELS = {
  admin: 'Admin',
  manager: 'Manager',
  team_lead: 'Team Lead',
  employee: 'Employee',
};

const ROLE_STYLES = {
  admin: 'bg-blue-50 text-blue-700 ring-blue-100',
  manager: 'bg-violet-50 text-violet-700 ring-violet-100',
  team_lead: 'bg-amber-50 text-amber-700 ring-amber-100',
  employee: 'bg-cyan-50 text-cyan-700 ring-cyan-100',
};

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700',
  inactive: 'bg-amber-50 text-amber-700',
  suspended: 'bg-rose-50 text-rose-700',
};

const STAT_STYLES = {
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
  cyan: 'bg-cyan-50 text-cyan-600',
};

const normalize = (value) =>
  String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');

const fullName = (person) =>
  `${person.first_name || ''} ${person.last_name || ''}`.trim() || 'Unnamed user';

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'U';

export default function AdminDashboard({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({});
  const [assignmentOptions, setAssignmentOptions] = useState({ projects: [], managers: [] });
  const [assignments, setAssignments] = useState([]);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [selectedProject, setSelectedProject] = useState('new');
  const [selectedManager, setSelectedManager] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectCode, setProjectCode] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [assignmentSuccess, setAssignmentSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');

    try {
      const [usersResponse, summaryResponse, optionsResponse, assignmentsResponse] = await Promise.all([
        api.get('/users'),
        api.get('/dashboard/summary'),
        api.get('/project-assignments/options'),
        api.get('/project-assignments'),
      ]);
      setUsers(usersResponse.data.data || []);
      setSummary(summaryResponse.data.data || {});
      const options = optionsResponse.data.data || { projects: [], managers: [] };
      setAssignmentOptions(options);
      setSelectedManager((current) =>
        current || String(options.managers[0]?.user_id || '')
      );
      setAssignments(assignmentsResponse.data.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load admin dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleAssignProject = async (event) => {
    event.preventDefault();
    setAssignmentError('');
    setAssignmentSuccess('');
    setSavingAssignment(true);

    const body = {
      managerId: Number(selectedManager),
      ...(selectedProject === 'new'
        ? {
            projectName,
            projectCode,
            description: projectDescription,
          }
        : { projectId: Number(selectedProject) }),
    };

    try {
      const response = await api.post('/project-assignments', body);
      setAssignmentSuccess(response.data.message || 'Project assigned successfully.');
      setProjectName('');
      setProjectCode('');
      setProjectDescription('');
      setSelectedProject('new');
      await loadDashboard();
    } catch (requestError) {
      setAssignmentError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save the project assignment.'
      );
    } finally {
      setSavingAssignment(false);
    }
  };

  const activeCount = users.filter(
    (person) => normalize(person.status) === 'active'
  ).length;
  const countRole = (role) =>
    users.filter((person) => normalize(person.role_name) === role).length;

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((person) => {
      const role = normalize(person.role_name);
      const status = normalize(person.status);
      const matchesRole = roleFilter === 'all' || role === roleFilter;
      const matchesStatus = statusFilter === 'all' || status === statusFilter;
      const haystack = [
        fullName(person),
        person.email,
        person.employee_code,
        person.department_name,
        person.team_name,
        person.manager_name,
        person.manager_email,
        person.team_lead_name,
        person.team_lead_email,
        person.supervisor_name,
        person.supervisor_email,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchesRole && matchesStatus && (!query || haystack.includes(query));
    });
  }, [users, search, roleFilter, statusFilter]);

  const stats = [
    { label: 'People', value: users.length, note: 'All workspace accounts', icon: Users, color: 'blue' },
    { label: 'Active accounts', value: activeCount, note: 'Ready to sign in', icon: CheckCircle2, color: 'emerald' },
    { label: 'Managers', value: countRole('manager'), note: 'Project owners', icon: BriefcaseBusiness, color: 'violet' },
    { label: 'Team leads', value: countRole('team_lead'), note: 'Team coordinators', icon: Activity, color: 'amber' },
    { label: 'Employees', value: countRole('employee'), note: 'Team members', icon: ClipboardList, color: 'cyan' },
    { label: 'Projects', value: summary.projects ?? 0, note: 'Tracked projects', icon: BriefcaseBusiness, color: 'violet' },
    { label: 'Tasks', value: summary.tasks ?? 0, note: 'Tracked tasks', icon: ClipboardList, color: 'cyan' },
  ];

  return (
    <div className="space-y-6 pb-8">
      <section className="overflow-hidden rounded-2xl bg-slate-950 px-6 py-7 text-white shadow-lg shadow-slate-900/10 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-blue-200">
              <ShieldCheck size={14} />
              ADMIN WORKSPACE
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Organization overview
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Welcome{currentUser?.name ? `, ${currentUser.name}` : ''}. Review your people, account status, teams, and reporting structure.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAssignmentForm((shown) => !shown)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-400"
            >
              <Plus size={15} />
              Assign project
            </button>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              Refresh data
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
          {error}
        </div>
      )}

      {assignmentSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          {assignmentSuccess}
        </div>
      )}

      {showAssignmentForm && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-blue-600">PROJECT MANAGEMENT</p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">Assign a project to a manager</h3>
              <p className="mt-1 text-xs text-slate-500">
                Choose an existing project or create one. Project and manager choices come from the database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAssignmentForm(false)}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close assignment form"
            >
              <X size={18} />
            </button>
          </div>

          {assignmentError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800" role="alert">
              {assignmentError}
            </div>
          )}

          {assignmentOptions.managers.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              No active manager accounts are available to assign. Add or activate a manager first.
            </div>
          ) : (
            <form onSubmit={handleAssignProject} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                Project
                <select
                  value={selectedProject}
                  onChange={(event) => setSelectedProject(event.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="new">Create a new project</option>
                  {assignmentOptions.projects.map((project) => (
                    <option key={project.project_id} value={project.project_id}>
                      {project.project_name}{project.project_code ? ` (${project.project_code})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                Assign manager
                <select
                  required
                  value={selectedManager}
                  onChange={(event) => setSelectedManager(event.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="" disabled>Select an active manager</option>
                  {assignmentOptions.managers.map((manager) => (
                    <option key={manager.user_id} value={manager.user_id}>
                      {`${manager.first_name} ${manager.last_name || ''}`.trim()} — {manager.email}
                    </option>
                  ))}
                </select>
              </label>

              {selectedProject === 'new' && (
                <>
                  <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    Project name
                    <input
                      required
                      maxLength={200}
                      value={projectName}
                      onChange={(event) => setProjectName(event.target.value)}
                      placeholder="Enter project name"
                      className="h-10 rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                    Project code <span className="font-normal text-slate-400">Optional</span>
                    <input
                      maxLength={50}
                      value={projectCode}
                      onChange={(event) => setProjectCode(event.target.value)}
                      placeholder="e.g. PRJ-2026-01"
                      className="h-10 rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-slate-700 md:col-span-2">
                    Description <span className="font-normal text-slate-400">Optional</span>
                    <textarea
                      rows={3}
                      value={projectDescription}
                      onChange={(event) => setProjectDescription(event.target.value)}
                      placeholder="Briefly describe the project"
                      className="resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                </>
              )}

              <div className="flex flex-wrap items-center gap-3 md:col-span-2">
                <button
                  type="submit"
                  disabled={savingAssignment || !selectedManager}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                >
                  <CheckCircle2 size={15} />
                  {savingAssignment ? 'Saving assignment…' : 'Save project assignment'}
                </button>
                <span className="text-[11px] text-slate-400">
                  The project and manager assignment are saved together.
                </span>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Organization statistics">
        {stats.map(({ label, value, note, icon: Icon, color }) => (
          <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {Number(value).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{note}</p>
              </div>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${STAT_STYLES[color]}`}>
                <Icon size={19} />
              </span>
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-bold tracking-[0.16em] text-blue-600">PROJECT OWNERSHIP</p>
            <h3 className="mt-1 text-base font-bold text-slate-900">Manager assignments</h3>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {assignments.length} active
          </span>
        </div>
        {assignments.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {assignments.map((assignment) => (
              <div key={assignment.project_assignment_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{assignment.project_name}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {assignment.project_code || 'No project code'} · Assigned {new Date(assignment.assigned_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-700">{assignment.manager_name}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{assignment.manager_email}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-7 text-center">
            <BriefcaseBusiness size={22} className="mx-auto text-slate-300" />
            <p className="mt-2 text-xs font-semibold text-slate-600">No project assignments yet</p>
            <p className="mt-1 text-[10px] text-slate-400">Create a project and assign its manager to get started.</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 lg:flex-row lg:items-end lg:justify-between sm:px-6">
          <div>
            <p className="text-[10px] font-bold tracking-[0.16em] text-blue-600">PEOPLE & REPORTING</p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">Team directory</h3>
            <p className="mt-1 text-xs text-slate-500">
              Employee details, status, manager, and team lead assignments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[210px] flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search people or teams"
                aria-label="Search people or teams"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </label>
            <label className="relative">
              <SlidersHorizontal size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                aria-label="Filter by role"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-600 outline-none focus:border-blue-400"
              >
                <option value="all">All roles</option>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="team_lead">Team lead</option>
                <option value="employee">Employee</option>
              </select>
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600 outline-none focus:border-blue-400"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3 text-[11px] text-slate-500 sm:px-6">
          <span>{loading ? 'Refreshing directory…' : `${visibleUsers.length} of ${users.length} people`}</span>
          <span className="hidden sm:inline">Passwords are never shown in this directory</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 sm:px-6">Person</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Team / department</th>
                <th className="px-4 py-3">Manager</th>
                <th className="px-4 py-3">Team lead</th>
                <th className="px-4 py-3">Reports to</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUsers.map((person) => {
                const name = fullName(person);
                const personRole = normalize(person.role_name);
                const status = normalize(person.status) || 'unknown';
                return (
                  <tr key={person.id} className="transition hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 sm:px-6">
                      <div className="flex min-w-[190px] items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                          {initials(name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-slate-800">{name}</span>
                          <span className="mt-1 block truncate text-[10px] text-slate-500">{person.email}</span>
                          {person.employee_code && (
                            <span className="mt-0.5 block text-[9px] text-slate-400">ID {person.employee_code}</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ring-inset ${ROLE_STYLES[personRole] || 'bg-slate-50 text-slate-600 ring-slate-200'}`}>
                        {ROLE_LABELS[personRole] || person.role_name}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="block text-xs font-medium text-slate-700">{person.team_name || 'Unassigned'}</span>
                      <span className="mt-1 block text-[10px] text-slate-400">{person.department_name || 'No department'}</span>
                    </td>
                    <DirectoryContact name={person.manager_name} email={person.manager_email} />
                    <DirectoryContact name={person.team_lead_name} email={person.team_lead_email} />
                    <DirectoryContact name={person.supervisor_name} email={person.supervisor_email} />
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${STATUS_STYLES[status] || 'bg-slate-100 text-slate-600'}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!loading && visibleUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <Users size={24} className="mx-auto text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-600">No matching people</p>
                    <p className="mt-1 text-xs text-slate-400">Adjust the search or filters and try again.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function DirectoryContact({ name, email }) {
  return (
    <td className="px-4 py-3.5">
      <span className="block max-w-[170px] truncate text-xs font-medium text-slate-700">{name || '—'}</span>
      <span className="mt-1 block max-w-[170px] truncate text-[10px] text-slate-400">{email || 'Not assigned'}</span>
    </td>
  );
}
