import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  ClipboardList,
  Plus,
  Play,
  Send,
  CheckCircle,
  RotateCcw,
  ExternalLink,
  Download,
  Paperclip,
  History as HistoryIcon,
  Clock,
  FolderKanban,
  UserCheck,
  Star,
  Search,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  TableProperties,
} from 'lucide-react';
import { Box } from '@mui/material';
import api from '../api/client';
import DashboardShell from './DashboardShell';
import SlaReports from './SlaReports';
import TaskInsights from './TaskInsights';
import { formatSlaCountdown } from '../utils/sla';
import UpcomingDeadlinesWidget from './UpcomingDeadlinesWidget';
import CalendarSection from '../pages/CalendarSection';

const todayDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const STATUS_BADGES = {
  TODO: 'bg-slate-100 text-slate-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  SUBMITTED: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REVISION_REQUESTED: 'bg-rose-100 text-rose-800',
  ON_HOLD: 'bg-slate-100 text-slate-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
};

const PRIORITY_BADGES = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-indigo-50 text-indigo-700',
  HIGH: 'bg-orange-100 text-orange-800',
  CRITICAL: 'bg-red-100 text-red-800',
};

export default function TaskBoard({ currentUser, onLogout, embedded = false }) {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [employeeDetails, setEmployeeDetails] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('deadline');
  const [viewMode, setViewMode] = useState('table');
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [page, setPage] = useState(1);

  // New Task Modal / Form State (TEAM_LEAD, MANAGER, ADMIN)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [startDate, setStartDate] = useState(todayDate);
  const [dueDate, setDueDate] = useState('');
  const [slaHours, setSlaHours] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  // Employee Work Submission State
  const [submittingTaskId, setSubmittingTaskId] = useState(null);
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [submissionFiles, setSubmissionFiles] = useState([]);

  // Lead / Manager Review State
  const [reviewingTaskId, setReviewingTaskId] = useState(null);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [rating, setRating] = useState('');
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [expandedHistoryTaskId, setExpandedHistoryTaskId] = useState(null);
  const [taskHistory, setTaskHistory] = useState({});
  const [historyLoadingTaskId, setHistoryLoadingTaskId] = useState(null);
  const [activeSection, setActiveSection] = useState('tasks');
  const [clockNow, setClockNow] = useState(Date.now());

  const currentRole = String(currentUser?.role || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const canAssignTasks = ['ADMIN', 'MANAGER', 'TEAM_LEAD'].includes(currentRole);
  const canReviewTasks = ['ADMIN', 'MANAGER', 'TEAM_LEAD'].includes(currentRole);

  const loadBoardData = async () => {
    setLoading(true);
    setError('');
    try {
      const taskRes = await api.get('/tasks');
      setTasks(taskRes.data.data || []);

      if (canAssignTasks) {
        try {
          const optionsRes = await api.get('/tasks/options');
          const nextProjects = optionsRes.data.data?.projects || [];
          const nextAssignees = optionsRes.data.data?.assignees || [];
          setProjects(nextProjects);
          setAssignees(nextAssignees);
          setProjectId((current) =>
            nextProjects.some((project) => String(project.id) === String(current))
              ? current
              : String(nextProjects[0]?.id || '')
          );
          setAssigneeId((current) =>
            nextAssignees.some((assignee) => String(assignee.id) === String(current))
              ? current
              : String(nextAssignees[0]?.id || '')
          );
        } catch (optionsError) {
          setProjects([]);
          setAssignees([]);
          setError(
            optionsError.response?.data?.message ||
              'Unable to load project and employee options.'
          );
        }
      }
    } catch (requestError) {
      setTasks([]);
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.error ||
          requestError.message ||
          'Unable to load tasks. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const loadEmployeeDetails = async () => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const response = await api.get('/auth/me');
      if (!response.data?.user) {
        throw new Error('Employee details were not returned by the server.');
      }
      setEmployeeDetails(response.data.user);
    } catch (requestError) {
      setProfileError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load employee details.'
      );
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    loadBoardData();
    if (currentRole === 'EMPLOYEE') loadEmployeeDetails();
  }, [currentRole]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tasks', {
        title,
        description,
        priority,
        startDate,
        dueDate,
        slaDurationHours: Number(slaHours),
        projectId: projectId || undefined,
        assigneeId: assigneeId || undefined,
      });
      setTitle('');
      setDescription('');
      setStartDate(todayDate());
      setDueDate('');
      setSlaHours('');
      setShowCreateForm(false);
      await loadBoardData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Failed to assign task.');
    }
  };

  const handleEmployeeSubmit = async (e, taskId) => {
    e.preventDefault();
    setError('');
    if (!submissionUrl.trim() && submissionFiles.length === 0) {
      setError('Add a deliverable link or at least one attachment.');
      return;
    }
    if (submissionFiles.length > 3 || submissionFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Choose up to 3 attachments, each no larger than 5 MB.');
      return;
    }

    const formData = new FormData();
    formData.append('submissionUrl', submissionUrl);
    formData.append('submissionNote', submissionNote);
    submissionFiles.forEach((file) => formData.append('attachments', file));

    setUpdatingTaskId(taskId);
    try {
      await api.post(`/tasks/${taskId}/submit`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSubmittingTaskId(null);
      setSubmissionUrl('');
      setSubmissionNote('');
      setSubmissionFiles([]);
      await loadBoardData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Failed to submit work.');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleStartTask = async (taskId) => {
    setError('');
    setUpdatingTaskId(taskId);
    try {
      await api.patch(`/tasks/${taskId}/start`);
      await loadBoardData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to start this task.');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleReviewDecision = async (taskId, decision) => {
    const numericRating = Number(rating);
    if (
      decision === 'APPROVED' &&
      (!rating || !Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5)
    ) {
      setError('Enter an approval rating between 1 and 5.');
      return;
    }

    try {
      await api.patch(`/tasks/${taskId}/review`, {
        status: decision,
        reviewFeedback: reviewFeedback.trim(),
        rating: decision === 'APPROVED' ? numericRating : undefined,
      });
      setReviewingTaskId(null);
      setReviewFeedback('');
      setRating('');
      await loadBoardData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Failed to review task.');
    }
  };

  const handleTaskHistory = async (taskId) => {
    if (expandedHistoryTaskId === taskId) {
      setExpandedHistoryTaskId(null);
      return;
    }
    setExpandedHistoryTaskId(taskId);
    setError('');
    if (taskHistory[taskId]) return;

    setHistoryLoadingTaskId(taskId);
    try {
      const response = await api.get(`/tasks/${taskId}/history`);
      setTaskHistory((current) => ({
        ...current,
        [taskId]: response.data.data || [],
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load task history.');
    } finally {
      setHistoryLoadingTaskId(null);
    }
  };

  const handleAttachmentDownload = async (taskId, file) => {
    setError('');
    try {
      const response = await api.get(
        `/tasks/${taskId}/attachments/${encodeURIComponent(file.id)}`,
        { responseType: 'blob' }
      );
      const objectUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to download attachment.');
    }
  };

  const filteredTasks = tasks
    .filter((task) => statusFilter === 'ALL' || task.status === statusFilter)
    .filter((task) => priorityFilter === 'ALL' || task.priority === priorityFilter)
    .filter((task) => {
      const query = searchQuery.trim().toLowerCase();
      if (!query) return true;
      return [
        task.title,
        task.description,
        task.project?.title,
        task.assignee?.name,
        task.assignee?.email,
      ].some((value) => String(value || '').toLowerCase().includes(query));
    })
    .sort((left, right) => {
      if (sortBy === 'title') return String(left.title).localeCompare(String(right.title));
      if (sortBy === 'priority') {
        const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
        return (order[left.priority] ?? 4) - (order[right.priority] ?? 4);
      }
      if (sortBy === 'status') return String(left.status).localeCompare(String(right.status));
      return String(left.dueDate || '9999-12-31').localeCompare(String(right.dueDate || '9999-12-31'));
    });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const pageTasks = filteredTasks.slice((page - 1) * pageSize, page * pageSize);
  const visibleTasks = viewMode === 'table'
    ? filteredTasks.filter((task) => task.id === expandedTaskId)
    : pageTasks;
  const employeeTasks = tasks.filter(
    (task) => String(task.assignee?.id) === String(currentUser?.id)
  );
  const profile = employeeDetails || currentUser;
  const employeeTaskStatuses = [
    { status: 'TODO', label: 'To do' },
    { status: 'IN_PROGRESS', label: 'In progress' },
    { status: 'SUBMITTED', label: 'Submitted' },
    { status: 'APPROVED', label: 'Approved' },
    { status: 'REVISION_REQUESTED', label: 'Needs revision' },
    { status: 'ON_HOLD', label: 'On hold' },
    { status: 'CANCELLED', label: 'Cancelled' },
  ];

  const taskContent = (
    <Box className="taskboard" sx={{ p: embedded ? 0 : { xs: 2, md: 3 } }}>
    <div className="space-y-6">
      {!embedded && (
        <div style={{ marginBottom: 16 }}>
          <UpcomingDeadlinesWidget />
        </div>
      )}
      {currentRole === 'EMPLOYEE' && (
        <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5" aria-labelledby="employee-details-heading">
          <div>
            <h2 id="employee-details-heading" className="text-lg font-bold text-slate-900">My employee details</h2>
            <p className="text-sm text-slate-500 mt-1">Your profile information and current task progress.</p>
          </div>
          {profileError && (
            <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
              {profileError}
            </div>
          )}
          {profileLoading && <p role="status" className="text-sm text-slate-500">Loading your employee details…</p>}
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
            {[
              ['Employee ID', profile?.employeeCode],
              ['Name', profile?.name],
              ['Email', profile?.email],
              ['Phone', profile?.phone],
              ['Department', profile?.departmentName],
              ['Team', profile?.teamName],
              ['Reports to', profile?.supervisorName],
              ['Joining date', profile?.joiningDate ? String(profile.joiningDate).slice(0, 10) : ''],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">{value || 'Not set'}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-3">My task status</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {employeeTaskStatuses.map(({ status, label }) => (
                <div key={status} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {employeeTasks.filter((task) => task.status === status).length}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Header & Controls */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Tasks & Approval Workflow</h2>
          <p className="text-xs text-slate-500">
            {currentRole === 'EMPLOYEE'
              ? 'View assigned tasks, upload completed deliverables, and track lead feedback'
              : 'Assign daily tasks, review submitted deliverables, and score employee performance'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="task-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
                setExpandedTaskId(null);
              }}
              placeholder="Search tasks, people, projects"
              aria-label="Search tasks, people, or projects"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
              setExpandedTaskId(null);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="SUBMITTED">Submitted (Pending Review)</option>
            <option value="APPROVED">Approved</option>
            <option value="REVISION_REQUESTED">Revision Requested</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
              setExpandedTaskId(null);
            }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium bg-white"
            aria-label="Filter tasks by priority"
          >
            <option value="ALL">All priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium bg-white"
            aria-label="Sort tasks"
          >
            <option value="deadline">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Status</option>
            <option value="title">Sort: Task name</option>
          </select>

          <div className="task-view-toggle" role="group" aria-label="Task list view">
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => { setViewMode('table'); setExpandedTaskId(null); }}
              aria-pressed={viewMode === 'table'}
              aria-label="Table view"
            >
              <TableProperties size={15} />
            </button>
            <button
              type="button"
              className={viewMode === 'cards' ? 'active' : ''}
              onClick={() => { setViewMode('cards'); setExpandedTaskId(null); }}
              aria-pressed={viewMode === 'cards'}
              aria-label="Card view"
            >
              <LayoutGrid size={15} />
            </button>
          </div>

          {canAssignTasks && (
            <button
              type="button"
              onClick={() => {
                const opening = !showCreateForm;
                setShowCreateForm(opening);
                if (opening) loadBoardData();
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus size={15} /> {showCreateForm ? 'Close Form' : 'Assign Task'}
            </button>
          )}
        </div>
      </div>

      {/* Create Task Form (Team Lead / Manager / Admin) */}
      {canAssignTasks && showCreateForm && (
        <form
          onSubmit={handleCreateTask}
          className="bg-white p-6 rounded-xl border border-blue-200 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">Assign New Task</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Task Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Build User Profile API endpoint"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deadline
              </label>
              <input
                type="date"
                value={dueDate}
                min={startDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SLA Duration (calendar hours from assignment)
              </label>
              <input
                type="number"
                min="1"
                max="8760"
                step="1"
                value={slaHours}
                onChange={(e) => setSlaHours(e.target.value)}
                placeholder="e.g. 48"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Task Description & Acceptance Criteria
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe expected output, tests, or deliverable format..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              required
            />
          </div>


          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                required
              >
                <option value="">Select a project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assign To
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                required
              >
                <option value="">Select an employee</option>
                {assignees.map((assignee) => (
                  <option key={assignee.id} value={assignee.id}>
                    {assignee.employee_code || 'ID unavailable'} — {assignee.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {projects.length === 0 && (
            <p className="text-xs text-amber-700">
              No active projects are assigned to you. Ask an admin or manager to assign a project before creating a task.
            </p>
          )}
          {assignees.length === 0 && (
            <p className="text-xs text-amber-700">
              {currentRole === 'TEAM_LEAD'
                ? 'No active employees are assigned to your team or projects. Ask an admin to create or activate an employee and assign them to a team or project you lead.'
                : 'No eligible active employees are available. Create or activate an employee before assigning a task.'}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!projects.length || !assignees.length}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
            >
              Create & Assign Task
            </button>
          </div>
        </form>
      )}

      <TaskInsights tasks={tasks} role={currentRole} assignees={assignees} now={clockNow} />

      {viewMode === 'table' && (
        <div className="task-table-card">
          <div className="task-table-scroll">
            <table className="task-table">
              <thead>
                <tr>
                  <th>Task ID</th>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Assignee</th>
                  <th>Assigned by</th>
                  <th>Manager</th>
                  <th>Team lead</th>
                  <th>Priority</th>
                  <th>Start date</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {pageTasks.map((task) => (
                  <tr key={task.id}>
                    <td>#{task.id}</td>
                    <td>
                      <strong>{task.title}</strong>
                    </td>
                    <td>{task.project?.title || '—'}</td>
                    <td>{task.assignee?.name || 'Unassigned'}</td>
                    <td>{task.assignedBy || '—'}</td>
                    <td>{task.manager || '—'}</td>
                    <td>{task.teamLead || '—'}</td>
                    <td>
                      <span className={`task-priority-chip ${task.priority?.toLowerCase() || 'low'}`}>
                        {task.priority || '—'}
                      </span>
                    </td>
                    <td>{task.startDate ? String(task.startDate).slice(0, 10) : 'Not set'}</td>
                    <td>
                      {task.dueDate ? String(task.dueDate).slice(0, 10) : 'Not set'}
                      {task.deadlineDueAtMs && !['APPROVED', 'CANCELLED'].includes(task.status) && (
                        <span className={`task-table-secondary ${Number(task.deadlineDueAtMs) < clockNow ? 'overdue' : ''}`}>
                          {formatSlaCountdown(task.deadlineDueAtMs, clockNow)}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`task-status-chip ${task.status?.toLowerCase() || 'todo'}`}>
                        {String(task.status || 'TODO').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="task-open-button"
                        onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                      >
                        {expandedTaskId === task.id ? 'Close details' : 'Open task'}
                      </button>
                    </td>
                  </tr>
                ))}
                {pageTasks.length === 0 && (
                  <tr><td colSpan={12} className="task-table-empty">No tasks match the selected filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="task-table-pagination">
            <span>
              {filteredTasks.length
                ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filteredTasks.length)} of ${filteredTasks.length}`
                : '0 tasks'}
            </span>
            <div>
              <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} aria-label="Previous page">
                <ChevronLeft size={16} />
              </button>
              <span>Page {page} of {pageCount}</span>
              <button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount} aria-label="Next page">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'table' && expandedTaskId && (
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">Task details &amp; actions</h3>
          <button type="button" className="task-open-button" onClick={() => setExpandedTaskId(null)}>Close details</button>
        </div>
      )}

      {/* Keep the existing submission, review, and history actions in the detail view. */}
      <div className="space-y-4">
        {visibleTasks.map((task) => {
          const isAssignee =
            ['EMPLOYEE', 'TEAM_LEAD'].includes(currentRole) &&
            String(task.assignee?.id) === String(currentUser.id);
          const canSubmitWork = ['TODO', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(task.status);

          return (
            <div
              key={task.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{task.title}</h3>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        STATUS_BADGES[task.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {task.status.replace('_', ' ')}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        PRIORITY_BADGES[task.priority] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">{task.description}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <FolderKanban size={13} /> {task.project?.title || '—'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck size={13} /> Assignee: <strong>{task.assignee?.name || 'Unassigned'}</strong>
                      {task.assignee?.role && (
                        <span>({String(task.assignee.role).replace('_', ' ')})</span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} /> Start: {task.startDate ? String(task.startDate).slice(0, 10) : 'Not set'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} /> Deadline: {task.dueDate ? String(task.dueDate).slice(0, 10) : 'Not set'}
                      {task.deadlineDueAtMs && !['APPROVED', 'CANCELLED'].includes(task.status) && (
                        <strong className={Number(task.deadlineDueAtMs) < clockNow ? 'text-rose-600' : 'text-slate-600'}>
                          · {formatSlaCountdown(task.deadlineDueAtMs, clockNow)}
                        </strong>
                      )}
                    </span>
                    {task.slaDurationHours && task.slaDueAtMs && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} /> SLA {task.slaDurationHours}h:
                        {!['APPROVED', 'CANCELLED'].includes(task.status) && (
                          <strong className={Number(task.slaDueAtMs) < clockNow ? 'text-rose-600' : 'text-slate-600'}>
                            {formatSlaCountdown(task.slaDueAtMs, clockNow)}
                          </strong>
                        )}
                      </span>
                    )}
                  </div>

                  {(task.submissionUrl || task.submissionNote || task.submissionFiles?.length > 0) && (
                    <div className="pt-1">
                      {task.submissionUrl && (
                        <a
                          href={task.submissionUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          <ExternalLink size={13} /> Deliverable link
                        </a>
                      )}
                      {task.submissionNote && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Note: {task.submissionNote}
                        </p>
                      )}
                      {task.submissionFiles?.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Submitted attachments">
                          {task.submissionFiles.map((file) => (
                            <li key={file.id}>
                              <button
                                type="button"
                                onClick={() => handleAttachmentDownload(task.id, file)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                              >
                                <Download size={13} /> {file.name}
                                <span className="text-slate-500">
                                  ({(file.size / (1024 * 1024)).toFixed(1)} MB)
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {task.reviewFeedback && (
                    <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      <strong>Reviewer Feedback:</strong> {task.reviewFeedback}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTaskHistory(task.id)}
                    disabled={historyLoadingTaskId === task.id}
                    className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <HistoryIcon size={13} />
                    {historyLoadingTaskId === task.id
                      ? 'Loading history…'
                      : expandedHistoryTaskId === task.id
                        ? 'Hide history'
                        : 'History'}
                  </button>
                  {isAssignee && task.status === 'TODO' && (
                    <button
                      type="button"
                      onClick={() => handleStartTask(task.id)}
                      disabled={updatingTaskId === task.id}
                      className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Play size={13} /> {updatingTaskId === task.id ? 'Starting…' : 'Start Task'}
                    </button>
                  )}
                  {isAssignee && canSubmitWork && (
                    <button
                      type="button"
                      onClick={() => {
                        const opening = submittingTaskId !== task.id;
                        setSubmittingTaskId(opening ? task.id : null);
                        setSubmissionUrl(opening ? task.submissionUrl || '' : '');
                        setSubmissionNote(opening ? task.submissionNote || '' : '');
                        setSubmissionFiles([]);
                      }}
                      disabled={updatingTaskId === task.id}
                      className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Send size={13} />{' '}
                      {task.status === 'REVISION_REQUESTED' ? 'Resubmit Work' : 'Upload Work'}
                    </button>
                  )}

                  {canReviewTasks && task.status === 'SUBMITTED' && (
                    <button
                      type="button"
                      onClick={() =>
                        setReviewingTaskId(reviewingTaskId === task.id ? null : task.id)
                      }
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg"
                    >
                      {reviewingTaskId === task.id ? 'Cancel Review' : 'Review Deliverable'}
                    </button>
                  )}
                </div>
              </div>

              {/* Employee Work Submission Drawer */}
              {submittingTaskId === task.id && (
                <form
                  onSubmit={(e) => handleEmployeeSubmit(e, task.id)}
                  className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3"
                >
                  <label className="block text-xs font-semibold text-slate-700">
                    Deliverable link <span className="font-normal text-slate-500">(optional)</span>
                    <input
                      type="url"
                      value={submissionUrl}
                      onChange={(e) => setSubmissionUrl(e.target.value)}
                      placeholder="https://example.com/deliverable"
                      className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Attach files <span className="font-normal text-slate-500">(PDF, PNG, JPEG, TXT; up to 3 files, 5 MB each)</span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain"
                      onChange={(e) => setSubmissionFiles(Array.from(e.target.files || []))}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <span className="mt-1 block font-normal text-slate-500">
                      {submissionFiles.length
                        ? submissionFiles.map((file) => file.name).join(', ')
                        : 'A link or at least one attachment is required.'}
                    </span>
                  </label>
                  <label className="block text-xs font-semibold text-slate-700 md:col-span-2">
                    Work summary <span className="font-normal text-slate-500">(optional)</span>
                    <input
                      type="text"
                      value={submissionNote}
                      onChange={(e) => setSubmissionNote(e.target.value)}
                      placeholder="Summarize the completed work..."
                      maxLength={4000}
                      className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-normal"
                    />
                  </label>
                  <div className="md:col-span-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittingTaskId(null);
                        setSubmissionFiles([]);
                      }}
                      className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updatingTaskId === task.id}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg disabled:opacity-60"
                    >
                      {updatingTaskId === task.id ? 'Submitting…' : 'Submit for Approval'}
                    </button>
                  </div>
                </form>
              )}

              {/* Lead / Manager Review & Rating Drawer */}
              {reviewingTaskId === task.id && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={reviewFeedback}
                      onChange={(e) => setReviewFeedback(e.target.value)}
                      placeholder="Write review feedback or revision notes..."
                      className="md:col-span-3 border border-slate-300 rounded-lg px-3 py-2 text-xs"
                    />
                    <div className="flex items-center gap-1.5 border border-slate-300 rounded-lg px-3 py-2 text-xs bg-slate-50">
                      <Star size={14} className="text-amber-500 shrink-0" />
                      <label className="text-slate-600">Rating:</label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                        className="w-full bg-transparent font-semibold text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewDecision(task.id, 'REVISION_REQUESTED')}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1"
                    >
                      <RotateCcw size={13} /> Request Revision
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewDecision(task.id, 'APPROVED')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1"
                    >
                      <CheckCircle size={13} /> Approve Task
                    </button>
                  </div>
                </div>
              )}

              {expandedHistoryTaskId === task.id && (
                <section className="pt-4 border-t border-slate-100" aria-label={`History for ${task.title}`}>
                  <h4 className="text-sm font-bold text-slate-800 mb-3">Task history</h4>
                  {historyLoadingTaskId === task.id ? (
                    <p role="status" className="text-xs text-slate-500">Loading task history…</p>
                  ) : taskHistory[task.id]?.length ? (
                    <ol className="space-y-3">
                      {taskHistory[task.id].map((event) => (
                        <li key={event.id} className="border-l-2 border-blue-200 pl-3">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-xs font-semibold text-slate-800">
                              {event.type === 'review' ? 'Review' : 'Status'}:
                              {' '}{String(event.status || '').replace(/_/g, ' ')}
                            </span>
                            <span className="text-xs text-slate-500">
                              by {event.actor} · {event.occurredAt
                                ? new Date(event.occurredAt).toLocaleString()
                                : 'Time unavailable'}
                            </span>
                            {event.rating && (
                              <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                                <Star size={12} /> {event.rating}/5
                              </span>
                            )}
                          </div>
                          {event.note && <p className="mt-1 text-xs text-slate-600">{event.note}</p>}
                          {event.url && (
                            <a
                              href={event.url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                            >
                              <ExternalLink size={12} /> Deliverable link
                            </a>
                          )}
                          {event.files?.length > 0 && (
                            <ul className="mt-2 flex flex-wrap gap-2">
                              {event.files.map((file) => (
                                <li key={file.id}>
                                  <button
                                    type="button"
                                    onClick={() => handleAttachmentDownload(task.id, file)}
                                    className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                                  >
                                    <Paperclip size={12} /> {file.name}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500">No task history is available yet.</p>
                  )}
                </section>
              )}
            </div>
          );
        })}

        {viewMode === 'cards' && filteredTasks.length === 0 && (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-400">
            No tasks match the selected filters.
          </div>
        )}
      </div>
    </div>
    </Box>
  );

  if (embedded) return taskContent;

  const isTeamLead = currentRole === 'TEAM_LEAD';
  return (
    <DashboardShell
      currentUser={currentUser}
      onLogout={onLogout}
      title={isTeamLead ? 'Team Lead dashboard' : 'Employee dashboard'}
      subtitle="Task assignments, deliverables, and approvals"
      navItems={[
        { id: 'tasks',    label: 'Task management', icon: ClipboardList },
        ...(isTeamLead ? [{ id: 'sla', label: 'SLA & Deadlines', icon: Clock }] : []),
        { id: 'calendar', label: 'Calendar',        icon: CalendarDays },
      ]}
      activeItem={activeSection}
      onNavigate={(section) => {
        setActiveSection(section);
        if (section === 'tasks') loadBoardData();
      }}
      loading={loading}
      onRefresh={loadBoardData}
    >
      {activeSection === 'calendar'
        ? <CalendarSection currentUser={currentUser} />
        : isTeamLead && activeSection === 'sla'
          ? <SlaReports />
          : taskContent
      }
    </DashboardShell>
  );
}