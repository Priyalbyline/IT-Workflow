import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Divider,
  Grid,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material';
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  Clock,
  Mail,
  Plus,
  UsersRound,
  Users,
} from 'lucide-react';
import api from '../api/client';
import DashboardShell from './DashboardShell';
import SlaReports from './SlaReports';
import TaskBoard from './TaskBoard';
import UpcomingDeadlinesWidget from './UpcomingDeadlinesWidget';
import CalendarSection from '../pages/CalendarSection';

const formatStatus = (status) =>
  String(status || 'unknown').replace(/_/g, ' ').toLowerCase();

const MANAGER_SECTIONS = [
  { id: 'manager-overview',  label: 'Overview',         icon: LayoutDashboard },
  { id: 'manager-tasks',     label: 'Task management',  icon: ClipboardList },
  { id: 'manager-projects',  label: 'Projects & leads', icon: FolderKanban },
  { id: 'manager-team-setup',label: 'Team setup',       icon: UsersRound },
  { id: 'manager-employees', label: 'Employees',        icon: ClipboardList },
  { id: 'manager-sla',       label: 'SLA & Deadlines',  icon: Clock },
  { id: 'manager-calendar',  label: 'Calendar',         icon: CalendarDays },
];

export default function ManagerDashboard({ currentUser, onLogout }) {
  const [activeSection, setActiveSection] = useState('manager-overview');
  const [taskBoardKey, setTaskBoardKey] = useState(0);
  const [data, setData] = useState({
    projects: [],
    teamLeads: [],
    availableTeamLeads: [],
    employees: [],
    leadAssignments: [],
    teams: [],
    departments: [],
  });
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedTeamLead, setSelectedTeamLead] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [teamDescription, setTeamDescription] = useState('');
  const [teamDepartmentId, setTeamDepartmentId] = useState('');
  const [teamLeadForTeam, setTeamLeadForTeam] = useState('');
  const [teamEmployeeIds, setTeamEmployeeIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeStatus, setEmployeeStatus] = useState('all');
  const [employeeSort, setEmployeeSort] = useState({ key: 'name', direction: 'asc' });
  const [employeePage, setEmployeePage] = useState(0);
  const [employeeRowsPerPage, setEmployeeRowsPerPage] = useState(10);
  const [saving, setSaving] = useState(false);
  const [savingTeam, setSavingTeam] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadManagerData = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/project-assignments/manager/options');
      const nextData = response.data.data || {};
      const projects = nextData.projects || [];
      const teamLeads = nextData.teamLeads || [];
      const availableTeamLeads = nextData.availableTeamLeads || [];
      setData({
        projects,
        teamLeads,
        availableTeamLeads,
        employees: nextData.employees || [],
        leadAssignments: nextData.leadAssignments || [],
        teams: nextData.teams || [],
        departments: nextData.departments || [],
      });
      setSelectedProject((current) =>
        projects.some((project) => String(project.project_id) === String(current))
          ? current
          : String(projects[0]?.project_id || '')
      );
      setSelectedTeamLead((current) =>
        teamLeads.some((lead) => String(lead.user_id) === String(current))
          ? current
          : ''
      );
      setTeamLeadForTeam((current) =>
        availableTeamLeads.some((lead) => String(lead.user_id) === String(current))
          ? current
          : ''
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load your project and team data.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadManagerData();
  }, []);

  const assignTeamLead = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const response = await api.post('/project-assignments/manager/team-leads', {
        projectId: Number(selectedProject),
        teamLeadId: Number(selectedTeamLead),
      });
      setSuccess(response.data.message || 'Team lead assigned to project.');
      setSelectedTeamLead('');
      await loadManagerData();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to assign this team lead.'
      );
    } finally {
      setSaving(false);
    }
  };

  const createTeam = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSavingTeam(true);
    try {
      const response = await api.post('/project-assignments/manager/teams', {
        teamName,
        teamCode,
        description: teamDescription,
        departmentId: teamDepartmentId || undefined,
        teamLeadId: Number(teamLeadForTeam),
        employeeIds: teamEmployeeIds.map(Number),
      });
      setSuccess(response.data.message || 'Team created and employees assigned.');
      setTeamName('');
      setTeamCode('');
      setTeamDescription('');
      setTeamDepartmentId('');
      setTeamLeadForTeam('');
      setTeamEmployeeIds([]);
      await loadManagerData();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to create the team.'
      );
    } finally {
      setSavingTeam(false);
    }
  };

  const activeEmployees = data.employees.filter(
    (employee) => String(employee.status).toLowerCase() === 'active'
  );
  const assignableEmployees = activeEmployees.filter(
    (employee) =>
      !employee.team_manager_id ||
      Number(employee.team_manager_id) === Number(currentUser?.id)
  );
  const filteredEmployees = data.employees
    .filter((employee) => employeeStatus === 'all' || String(employee.status).toLowerCase() === employeeStatus)
    .filter((employee) => {
      const query = employeeSearch.trim().toLowerCase();
      if (!query) return true;
      return [
        employee.first_name,
        employee.last_name,
        employee.email,
        employee.employee_code,
        employee.department_name,
        employee.team_name,
        employee.team_lead_name,
      ].some((value) => String(value || '').toLowerCase().includes(query));
    })
    .sort((left, right) => {
      const value = (employee) => {
        if (employeeSort.key === 'name') return `${employee.first_name || ''} ${employee.last_name || ''}`.trim();
        return employee[employeeSort.key] || '';
      };
      return String(value(left)).localeCompare(String(value(right))) * (employeeSort.direction === 'asc' ? 1 : -1);
    });
  const pagedEmployees = filteredEmployees.slice(
    employeePage * employeeRowsPerPage,
    employeePage * employeeRowsPerPage + employeeRowsPerPage
  );
  const toggleEmployeeSort = (key) => {
    setEmployeeSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
    setEmployeePage(0);
  };
  const navigateToSection = (sectionId) => {
    setActiveSection(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const refreshDashboard = async () => {
    await loadManagerData();
    setTaskBoardKey((key) => key + 1);
  };

  return (
    <DashboardShell
      currentUser={currentUser}
      onLogout={onLogout}
      title="Manager dashboard"
      subtitle="Projects, team leads, teams, and employee details"
      navItems={MANAGER_SECTIONS}
      activeItem={activeSection}
      onNavigate={navigateToSection}
      loading={loading}
      onRefresh={refreshDashboard}
    >
      {activeSection === 'manager-calendar' ? (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
          <CalendarSection currentUser={currentUser} />
        </Box>
      ) : (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2.5} sx={{ width: 'min(100%, 1500px)', mx: 'auto' }}>
              {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
              {success && <Alert severity="success" onClose={() => setSuccess('')}>{success}</Alert>}
              <Box id="manager-overview" sx={{ scrollMarginTop: 16 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 2 }}>
                  <Box>
                    <Typography variant="h5" fontSize={22} fontWeight={750}>Welcome{currentUser?.name ? `, ${currentUser.name}` : ''}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      View Admin-assigned projects, assign team leads, and manage team membership.
                    </Typography>
                  </Box>
                </Stack>
                <Card variant="outlined" sx={{ overflow: 'hidden' }}>
                  <Grid container>
                    {[
                      { label: 'Active projects', value: data.projects.filter((project) => String(project.status).toLowerCase() === 'active').length, icon: BriefcaseBusiness, tone: '#DBEAFE', color: '#356FAF' },
                      { label: 'Available team leads', value: data.teamLeads.length, icon: Users, tone: '#FEF3C7', color: '#B45309' },
                      { label: 'Teams', value: data.teams.length, icon: Building2, tone: '#E2EAF4', color: '#64748B' },
                      { label: 'Employees', value: data.employees.length, icon: CheckCircle2, tone: '#DCFCE7', color: '#15803D' },
                    ].map(({ label, value, icon: Icon, tone, color }, index, items) => (
                      <Grid item xs={6} sm={3} key={label}>
                        <Box sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1,
                          minHeight: 88,
                          px: { xs: 1.5, sm: 2 },
                          py: 1.5,
                          borderRight: { xs: 'none', sm: index < items.length - 1 ? '1px solid' : 'none' },
                          borderBottom: { xs: index < 2 ? '1px solid' : 'none', sm: 'none' },
                          borderColor: 'divider',
                        }}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" color="text.secondary" fontWeight={600} noWrap>{label}</Typography>
                            <Typography variant="h4" fontSize={25} fontWeight={750} sx={{ mt: 0.35 }}>{value}</Typography>
                          </Box>
                          <Box sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 2, bgcolor: tone, color }}>
                            <Icon size={18} />
                          </Box>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </Card>
              </Box>
              <Box id="manager-tasks" sx={{ scrollMarginTop: 16 }}>
                <TaskBoard key={taskBoardKey} currentUser={currentUser} embedded />
              </Box>
              <Box>
                <UpcomingDeadlinesWidget />
              </Box>
              <Card id="manager-projects" variant="outlined" sx={{ scrollMarginTop: 16 }}>
                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={0.5} sx={{ mb: 2.25 }}>
                    <Box>
                      <Typography variant="h6" fontSize={17} fontWeight={700}>Projects assigned to you</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                        Project assignments and team lead coverage.
                      </Typography>
                    </Box>
                    <Chip size="small" variant="outlined" label={`${data.projects.length} projects`} sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }} />
                  </Stack>
                  {data.projects.length ? (
                    <Grid container spacing={1.5}>
                      {data.projects.map((project) => {
                        const projectLeads = data.leadAssignments.filter(
                          (assignment) => Number(assignment.project_id) === Number(project.project_id)
                        );
                        return (
                          <Grid item xs={12} md={6} key={project.project_id}>
                            <Card variant="outlined" sx={{ height: '100%', boxShadow: 'none' }}>
                              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                                  <Box sx={{ minWidth: 0 }}>
                                    <Typography fontWeight={700} fontSize={15}>{project.project_name}</Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: 13 }}>
                                      {project.project_code || 'No project code'}
                                    </Typography>
                                  </Box>
                                  <Chip size="small" label={formatStatus(project.status)} color={String(project.status).toLowerCase() === 'active' ? 'success' : 'default'} />
                                </Stack>
                                {project.description && (
                                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25, lineHeight: 1.55 }}>
                                    {project.description}
                                  </Typography>
                                )}
                                <Divider sx={{ my: 1.5 }} />
                                <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: '.04em' }}>
                                  Assigned team leads
                                </Typography>
                                {projectLeads.length ? (
                                  <Stack spacing={0.75} sx={{ mt: 1 }}>
                                    {projectLeads.map((assignment) => (
                                      <Stack key={assignment.project_assignment_id} direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={0.25}>
                                        <Typography variant="body2" fontWeight={600}>{assignment.team_lead_name}</Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: 13 }}>{assignment.team_lead_email}</Typography>
                                      </Stack>
                                    ))}
                                  </Stack>
                                ) : (
                                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>No team lead assigned yet.</Typography>
                                )}
                              </CardContent>
                            </Card>
                          </Grid>
                        );
                      })}
                    </Grid>
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', borderStyle: 'dashed' }}>
                      <BriefcaseBusiness size={22} color="#94A3B8" />
                      <Typography fontWeight={650} sx={{ mt: 1 }}>No projects assigned to you</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Ask Admin to assign a project to your manager account.</Typography>
                    </Paper>
                  )}
                  <Box component="form" onSubmit={assignTeamLead} sx={{ mt: 2.5, p: { xs: 1.5, sm: 2 }, borderRadius: 2.5, bgcolor: '#F8FAFC', border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>Assign a team lead to a project</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.75 }}>Choose a project and an available team lead.</Typography>
                    <Grid container spacing={1.5} alignItems="flex-end">
                      <Grid item xs={12} md={5}>
                        <TextField
                          select
                          fullWidth
                          size="small"
                          label="Project"
                          required
                          value={selectedProject}
                          onChange={(event) => setSelectedProject(event.target.value)}
                          disabled={!data.projects.length}
                        >
                          <MenuItem value="">Select an assigned project</MenuItem>
                          {data.projects.map((project) => (
                            <MenuItem key={project.project_id} value={String(project.project_id)}>{project.project_name}</MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={12} md={5}>
                        <TextField
                          select
                          fullWidth
                          size="small"
                          label="Assign team lead"
                          required
                          value={selectedTeamLead}
                          onChange={(event) => setSelectedTeamLead(event.target.value)}
                          disabled={!data.teamLeads.length}
                        >
                          <MenuItem value="">Select an active team lead</MenuItem>
                          {data.teamLeads.map((lead) => (
                            <MenuItem key={lead.user_id} value={String(lead.user_id)}>
                              {`${lead.first_name} ${lead.last_name || ''}`.trim()} — {lead.email}
                              {lead.team_names ? ` · ${lead.team_names}` : ''}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={12} md={2}>
                        <Button
                          type="submit"
                          fullWidth
                          variant="contained"
                          startIcon={<Plus size={16} />}
                          disabled={saving || !data.projects.length || !data.teamLeads.length}
                        >
                          {saving ? 'Assigning…' : 'Assign'}
                        </Button>
                      </Grid>
                    </Grid>
                    {!data.teamLeads.length && (
                      <Alert severity="warning" sx={{ mt: 1.5 }}>No active team leads are available to assign.</Alert>
                    )}
                  </Box>
                </CardContent>
              </Card>
              <Card id="manager-team-setup" variant="outlined" sx={{ scrollMarginTop: 16 }}>
                <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                  <Box sx={{ mb: 2.25 }}>
                    <Typography variant="h6" fontSize={17} fontWeight={700}>Create a team and assign its members</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                      Set up a team and choose its department, lead, and members.
                    </Typography>
                  </Box>
                  {data.teams.length > 0 && (
                    <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                      {data.teams.map((team) => (
                        <Grid item xs={12} md={6} key={team.team_id}>
                          <Card variant="outlined" sx={{ boxShadow: 'none' }}>
                            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                                <Box>
                                  <Typography fontWeight={700}>{team.team_name}</Typography>
                                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                                    {team.team_code || 'No team code'} · {team.department_name || 'No department'}
                                  </Typography>
                                </Box>
                                <Chip size="small" label={formatStatus(team.status)} />
                              </Stack>
                              <Divider sx={{ my: 1.25 }} />
                              <Stack direction="row" justifyContent="space-between" spacing={1}>
                                <Typography variant="body2">Lead: {team.team_lead_name}</Typography>
                                <Typography variant="body2" color="text.secondary">{team.employee_count} employees</Typography>
                              </Stack>
                            </CardContent>
                          </Card>
                        </Grid>
                      ))}
                    </Grid>
                  )}
                  <Box component="form" onSubmit={createTeam} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2.5, bgcolor: '#F8FAFC', border: '1px solid', borderColor: 'divider' }}>
                    <Grid container spacing={2}>
                      <Grid item xs={12} md={6}>
                        <TextField required fullWidth size="small" label="Team name" value={teamName} onChange={(event) => setTeamName(event.target.value)} inputProps={{ maxLength: 100 }} placeholder="Enter team name" />
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <TextField fullWidth size="small" label="Team code (optional)" value={teamCode} onChange={(event) => setTeamCode(event.target.value)} inputProps={{ maxLength: 50 }} placeholder="Enter team code" />
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <TextField select fullWidth size="small" label="Department" value={teamDepartmentId} onChange={(event) => setTeamDepartmentId(event.target.value)}>
                          <MenuItem value="">No department</MenuItem>
                          {data.departments.map((department) => (
                            <MenuItem key={department.department_id} value={String(department.department_id)}>{department.department_name}</MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <TextField select required fullWidth size="small" label="Team lead" value={teamLeadForTeam} onChange={(event) => setTeamLeadForTeam(event.target.value)}>
                          <MenuItem value="">Select an active team lead</MenuItem>
                          {data.availableTeamLeads.map((lead) => (
                            <MenuItem key={lead.user_id} value={String(lead.user_id)}>
                              {`${lead.first_name} ${lead.last_name || ''}`.trim()} — {lead.email}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={12}>
                        <TextField
                          select
                          required
                          fullWidth
                          size="small"
                          label="Employees"
                          value={teamEmployeeIds}
                          disabled={!assignableEmployees.length}
                          onChange={(event) => setTeamEmployeeIds(event.target.value)}
                          SelectProps={{
                            multiple: true,
                            renderValue: (selected) => `${selected.length} employee${selected.length === 1 ? '' : 's'} selected`,
                          }}
                          helperText="Select one or more active employees. Employees already in another manager’s team cannot be moved."
                        >
                          {assignableEmployees.map((employee) => (
                            <MenuItem key={employee.user_id} value={String(employee.user_id)}>
                              <Checkbox checked={teamEmployeeIds.includes(String(employee.user_id))} />
                              <ListItemText
                                primary={`${employee.first_name} ${employee.last_name || ''}`.trim()}
                                secondary={`${employee.email}${employee.team_name ? ` · Current team: ${employee.team_name}` : ' · Unassigned'}`}
                              />
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={12}>
                        <TextField
                          fullWidth
                          multiline
                          minRows={2}
                          size="small"
                          label="Description (optional)"
                          value={teamDescription}
                          onChange={(event) => setTeamDescription(event.target.value)}
                          inputProps={{ maxLength: 4000 }}
                          placeholder="Describe this team"
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5}>
                          <Button
                            type="submit"
                            variant="contained"
                            startIcon={<Plus size={16} />}
                            disabled={
                              savingTeam ||
                              !data.availableTeamLeads.length ||
                              !assignableEmployees.length ||
                              !teamEmployeeIds.length
                            }
                          >
                            {savingTeam ? 'Creating team…' : 'Create team'}
                          </Button>
                          <Typography variant="body2" color="text.secondary" fontSize={13}>
                            Assigning members updates their team details.
                          </Typography>
                        </Stack>
                      </Grid>
                      {(!data.availableTeamLeads.length || !assignableEmployees.length) && (
                        <Grid item xs={12}>
                          <Alert severity="warning">
                            An unassigned active team lead and at least one active employee are required to create a team.
                          </Alert>
                        </Grid>
                      )}
                    </Grid>
                  </Box>
                </CardContent>
              </Card>
              <Card id="manager-employees" variant="outlined" sx={{ overflow: 'hidden', scrollMarginTop: 16 }}>
                <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
                  <Typography variant="h6" fontSize={17} fontWeight={700}>Employee list and reporting</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                    Team lead and department details from each employee’s team record.
                  </Typography>
                </Box>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ px: { xs: 2, sm: 2.5 }, pb: 1.5 }}>
                  <TextField
                    size="small"
                    value={employeeSearch}
                    onChange={(event) => { setEmployeeSearch(event.target.value); setEmployeePage(0); }}
                    placeholder="Search name, email, ID, team"
                    inputProps={{ 'aria-label': 'Search employees' }}
                    sx={{ width: { xs: '100%', sm: 320 } }}
                  />
                  <TextField
                    select
                    size="small"
                    label="Status"
                    value={employeeStatus}
                    onChange={(event) => { setEmployeeStatus(event.target.value); setEmployeePage(0); }}
                    sx={{ width: { xs: '100%', sm: 160 } }}
                  >
                    <MenuItem value="all">All statuses</MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="inactive">Inactive</MenuItem>
                    <MenuItem value="suspended">Suspended</MenuItem>
                  </TextField>
                </Stack>
                <TableContainer>
                  <Table size="small" aria-label="Employee list and reporting" sx={{ minWidth: 780 }}>
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>
                          <TableSortLabel active={employeeSort.key === 'name'} direction={employeeSort.key === 'name' ? employeeSort.direction : 'asc'} onClick={() => toggleEmployeeSort('name')}>Employee</TableSortLabel>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>
                          <TableSortLabel active={employeeSort.key === 'team_name'} direction={employeeSort.key === 'team_name' ? employeeSort.direction : 'asc'} onClick={() => toggleEmployeeSort('team_name')}>Team / department</TableSortLabel>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>
                          <TableSortLabel active={employeeSort.key === 'team_lead_name'} direction={employeeSort.key === 'team_lead_name' ? employeeSort.direction : 'asc'} onClick={() => toggleEmployeeSort('team_lead_name')}>Team lead</TableSortLabel>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>
                          <TableSortLabel active={employeeSort.key === 'status'} direction={employeeSort.key === 'status' ? employeeSort.direction : 'asc'} onClick={() => toggleEmployeeSort('status')}>Status</TableSortLabel>
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pagedEmployees.map((employee) => (
                        <TableRow key={employee.user_id} hover>
                          <TableCell>
                            <Typography fontSize={14} fontWeight={650}>
                              {`${employee.first_name || ''} ${employee.last_name || ''}`.trim() || 'Name not set'}
                            </Typography>
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.35 }}>
                              <Mail size={13} color="#64748B" />
                              <Typography variant="body2" color="text.secondary" fontSize={13}>{employee.email}</Typography>
                            </Stack>
                            {(employee.phone || employee.employee_code) && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.3 }}>
                                {employee.employee_code ? `ID ${employee.employee_code}` : ''}
                                {employee.employee_code && employee.phone ? ' · ' : ''}
                                {employee.phone ? `Phone ${employee.phone}` : ''}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{employee.team_name || 'Team not assigned'}</Typography>
                            <Typography variant="caption" color="text.secondary">{employee.department_name || 'Department not assigned'}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{employee.team_lead_name || 'Team lead not assigned'}</Typography>
                            <Typography variant="caption" color="text.secondary">{employee.team_lead_email || '—'}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={formatStatus(employee.status)}
                              color={String(employee.status).toLowerCase() === 'active' ? 'success' : String(employee.status).toLowerCase() === 'suspended' ? 'error' : 'default'}
                              variant="outlined"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                      {!filteredEmployees.length && !loading && (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                            {data.employees.length ? 'No employees match these filters.' : 'No employee records are available yet.'}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
                <TablePagination
                  component="div"
                  count={filteredEmployees.length}
                  page={employeePage}
                  onPageChange={(_event, nextPage) => setEmployeePage(nextPage)}
                  rowsPerPage={employeeRowsPerPage}
                  onRowsPerPageChange={(event) => {
                    setEmployeeRowsPerPage(Number(event.target.value));
                    setEmployeePage(0);
                  }}
                  rowsPerPageOptions={[5, 10, 25]}
                  labelRowsPerPage="Rows:"
                />
              </Card>
              <Box id="manager-sla" sx={{ scrollMarginTop: 16 }}>
                <SlaReports />
              </Box>
            </Stack>
      </Box>
      )}
    </DashboardShell>
  );
}
