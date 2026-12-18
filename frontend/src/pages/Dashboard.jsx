import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users
} from "lucide-react";

import api from "../api/client";

const roleLabels = {
  admin: "Admin",
  manager: "Manager",
  team_lead: "Team lead",
  employee: "Employee"
};

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";

const roleKey = (role = "") =>
  String(role).toLowerCase().replace(/[\s-]+/g, "_");

export default function Dashboard({ currentUser, onLogout }) {
  const user = currentUser;
  const [summary, setSummary] = useState({});
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const requests = [api.get("/dashboard/summary")];
      if (roleKey(user?.role) === "admin") {
        requests.push(api.get("/users"));
      }

      const [dashboardResponse, usersResponse] = await Promise.all(requests);
      setSummary(dashboardResponse.data.data || {});
      setUsers(usersResponse?.data.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load dashboard"
      );

      if (requestError.response?.status === 401) {
        onLogout?.();
        navigate("/login", { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const logout = () => {
    onLogout?.();
    navigate("/login", { replace: true });
  };

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((item) => {
      const itemRole = roleKey(item.role_name);
      const itemStatus = String(item.status || "").toLowerCase();
      const matchesRole = roleFilter === "all" || itemRole === roleFilter;
      const matchesStatus = statusFilter === "all" || itemStatus === statusFilter;
      const searchable = [
        item.first_name,
        item.last_name,
        item.email,
        item.employee_code,
        item.department_name,
        item.team_name,
        item.manager_name,
        item.manager_email,
        item.team_lead_name,
        item.team_lead_email,
        item.supervisor_name
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesRole && matchesStatus && (!query || searchable.includes(query));
    });
  }, [users, search, roleFilter, statusFilter]);

  if (loading && !user) {
    return <div className="dashboard-loading">Loading your workspace…</div>;
  }

  if (!user) {
    return (
      <main className="dashboard-error-page">
        <div className="dashboard-error-card">
          <ShieldCheck size={24} />
          <h1>Dashboard unavailable</h1>
          <p>{error || "Your account could not be loaded."}</p>
          <button type="button" className="button-primary" onClick={loadDashboard}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  const role = roleKey(user.role);
  const activeUsers = users.filter((item) => item.status === "active").length;
  const countRole = (name) =>
    users.filter((item) => roleKey(item.role_name) === name).length;

  const statCards = role === "admin"
    ? [
        { label: "People", value: users.length, note: "Accounts in the workspace", icon: Users, tone: "blue" },
        { label: "Active", value: activeUsers, note: "Currently enabled", icon: Check, tone: "green" },
        { label: "Managers", value: countRole("manager"), note: "Project owners", icon: BriefcaseBusiness, tone: "violet" },
        { label: "Team leads", value: countRole("team_lead"), note: "Team coordinators", icon: Activity, tone: "amber" },
        { label: "Employees", value: countRole("employee"), note: "Team members", icon: ClipboardList, tone: "cyan" },
        { label: "Projects", value: summary.projects ?? 0, note: "Across the organization", icon: BriefcaseBusiness, tone: "violet" },
        { label: "Tasks", value: summary.tasks ?? 0, note: "Tracked in the workflow", icon: ClipboardList, tone: "cyan" }
      ]
    : Object.entries(summary).map(([key, value], index) => {
        const icons = [ClipboardList, Check, Activity, BriefcaseBusiness];
        const Icon = icons[index % icons.length];
        return {
          label: key.replaceAll("_", " "),
          value: value ?? 0,
          note: "Your workspace overview",
          icon: Icon,
          tone: ["blue", "green", "amber", "violet"][index % 4]
        };
      });

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <a className="dashboard-brand" href="/">
          <span className="brand-mark"><Activity size={21} /></span>
          <span>
            <strong>Workwise</strong>
            <small>IT WORKFLOW</small>
          </span>
        </a>

        <div className="sidebar-section-label">WORKSPACE</div>
        <div className="dashboard-nav-item active">
          <LayoutDashboard size={18} />
          <span>Overview</span>
        </div>
        {role === "admin" && (
          <a className="dashboard-nav-item" href="#people">
            <Users size={18} />
            <span>People</span>
          </a>
        )}

        <div className="sidebar-spacer" />
        <div className="sidebar-profile">
          <div className="profile-avatar">{initials(user.name)}</div>
          <div className="profile-copy">
            <strong>{user.name}</strong>
            <span>{roleLabels[role] || role}</span>
          </div>
          <button type="button" className="icon-button logout-icon" onClick={logout} aria-label="Log out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="breadcrumb">Workspace <span>/</span> Overview</div>
          <div className="topbar-user">
            <span className="topbar-role">{roleLabels[role] || role}</span>
            <div className="profile-avatar small">{initials(user.name)}</div>
          </div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-heading">
            <div>
              <p className="eyebrow">{role === "admin" ? "ADMINISTRATION" : "YOUR WORKSPACE"}</p>
              <h1>Good to see you, {user.name.split(" ")[0]}</h1>
              <p className="heading-subtitle">
                {role === "admin"
                  ? "Your organization at a glance. People, roles, and work in one place."
                  : "Here is the latest activity across your workspace."}
              </p>
            </div>
            <button type="button" className="button-secondary" onClick={loadDashboard} disabled={loading}>
              <RefreshCw size={16} className={loading ? "spin" : ""} />
              Refresh
            </button>
          </section>

          {error && <div className="dashboard-alert" role="alert">{error}</div>}

          <section className="dashboard-stats" aria-label="Workspace statistics">
            {statCards.map(({ label, value, note, icon: Icon, tone }) => (
              <article className="dashboard-stat-card" key={label}>
                <div className={`stat-icon-wrap ${tone}`}><Icon size={19} /></div>
                <p>{label}</p>
                <strong>{Number(value).toLocaleString()}</strong>
                <span>{note}</span>
              </article>
            ))}
          </section>

          {role === "admin" ? (
            <section className="people-panel" id="people">
              <div className="people-panel-heading">
                <div>
                  <p className="eyebrow">ORGANIZATION</p>
                  <h2>People directory</h2>
                  <p>Review account status, team assignments, and reporting contacts.</p>
                </div>
                <span className="people-count">{filteredUsers.length} of {users.length} people</span>
              </div>

              <div className="directory-toolbar">
                <label className="directory-search">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search name, email, team, manager…"
                    aria-label="Search people"
                  />
                </label>
                <label className="directory-select">
                  <Users size={16} />
                  <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter by role">
                    <option value="all">All roles</option>
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="team_lead">Team lead</option>
                    <option value="employee">Employee</option>
                  </select>
                  <ChevronDown size={15} />
                </label>
                <label className="directory-select">
                  <Activity size={16} />
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  <ChevronDown size={15} />
                </label>
              </div>

              <div className="directory-table-wrap">
                <table className="directory-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Role</th>
                      <th>Team</th>
                      <th>Manager</th>
                      <th>Team lead</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((person) => {
                      const personName = `${person.first_name || ""} ${person.last_name || ""}`.trim() || "Unnamed user";
                      const personRole = roleKey(person.role_name);
                      const status = String(person.status || "unknown").toLowerCase();
                      return (
                        <tr key={person.id}>
                          <td>
                            <div className="employee-cell">
                              <div className={`profile-avatar table-avatar ${personRole}`}>{initials(personName)}</div>
                              <div>
                                <strong>{personName}</strong>
                                <span>{person.employee_code || person.email}</span>
                                {person.employee_code && <small>{person.email}</small>}
                              </div>
                            </div>
                          </td>
                          <td><span className={`role-pill ${personRole}`}>{roleLabels[personRole] || person.role_name}</span></td>
                          <td>
                            <div className="assignment-cell">
                              <strong>{person.team_name || "Unassigned"}</strong>
                              <span>{person.department_name || "No department"}</span>
                            </div>
                          </td>
                          <td>
                            <div className="assignment-cell">
                              <strong>{person.manager_name || person.supervisor_name || "—"}</strong>
                              <span>{person.manager_email || person.supervisor_email || "No manager assigned"}</span>
                            </div>
                          </td>
                          <td>
                            <div className="assignment-cell">
                              <strong>{person.team_lead_name || "—"}</strong>
                              <span>{person.team_lead_email || "No team lead assigned"}</span>
                            </div>
                          </td>
                          <td><span className={`status-pill ${status}`}><span />{status}</span></td>
                        </tr>
                      );
                    })}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan="6" className="empty-directory">
                          <Users size={22} />
                          <strong>No people found</strong>
                          <span>Try changing your search or filters.</span>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <section className="people-panel overview-panel">
              <div className="people-panel-heading">
                <div>
                  <p className="eyebrow">OVERVIEW</p>
                  <h2>Your work summary</h2>
                  <p>Current totals for your role and assignments.</p>
                </div>
              </div>
              {Object.keys(summary).length === 0 && (
                <p className="empty-overview">There is no summary data available yet.</p>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
