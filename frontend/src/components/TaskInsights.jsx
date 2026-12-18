import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Box, Card, CardContent, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';

const STATUS_COLORS = {
  TODO: '#94A3B8',
  IN_PROGRESS: '#356FAF',
  SUBMITTED: '#B45309',
  APPROVED: '#15803D',
  REVISION_REQUESTED: '#DC2626',
  ON_HOLD: '#64748B',
  CANCELLED: '#CBD5E1',
};

const STATUS_LABELS = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  REVISION_REQUESTED: 'Needs revision',
  ON_HOLD: 'On hold',
  CANCELLED: 'Cancelled',
};

const toDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

function isWithinDays(value, days, now) {
  if (days === 'all') return true;
  const date = toDate(value);
  if (!date) return true;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - Number(days) + 1);
  return date >= start && date <= now;
}

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function TaskInsights({ tasks = [], role = '', assignees = [], now = Date.now() }) {
  const [period, setPeriod] = useState('30');
  const filteredTasks = useMemo(
    () => tasks.filter((task) => isWithinDays(task.assignedAt, period, new Date(now))),
    [tasks, period, now]
  );
  const summary = useMemo(() => {
    const activeTasks = filteredTasks.filter((task) => !['APPROVED', 'CANCELLED'].includes(task.status));
    const overdue = activeTasks.filter(
      (task) => task.deadlineDueAtMs != null && Number(task.deadlineDueAtMs) < now
    ).length;
    return {
      total: filteredTasks.length,
      completed: filteredTasks.filter((task) => task.status === 'APPROVED').length,
      inProgress: filteredTasks.filter((task) => task.status === 'IN_PROGRESS').length,
      overdue,
    };
  }, [filteredTasks, now]);

  const statusData = useMemo(() => {
    const counts = new Map();
    filteredTasks.forEach((task) => {
      const status = task.status || 'TODO';
      counts.set(status, (counts.get(status) || 0) + 1);
    });
    return [...counts.entries()].map(([status, value]) => ({
      status,
      name: STATUS_LABELS[status] || status.replace(/_/g, ' '),
      value,
      color: STATUS_COLORS[status] || '#64748B',
    }));
  }, [filteredTasks]);

  const projectData = useMemo(() => {
    const groups = new Map();
    filteredTasks.forEach((task) => {
      const name = task.project?.title || 'Unassigned project';
      const key = String(task.project?.id || name);
      const current = groups.get(key) || { name, assigned: 0, completed: 0 };
      current.assigned += 1;
      if (task.status === 'APPROVED') current.completed += 1;
      groups.set(key, current);
    });
    return [...groups.values()].sort((a, b) => b.assigned - a.assigned).slice(0, 8);
  }, [filteredTasks]);

  const employeeData = useMemo(() => {
    const groups = new Map();
    filteredTasks.forEach((task) => {
      if (!task.assignee?.id) return;
      const id = String(task.assignee.id);
      const current = groups.get(id) || {
        name: task.assignee.name || 'Employee',
        assigned: 0,
        completed: 0,
      };
      current.assigned += 1;
      if (task.status === 'APPROVED') current.completed += 1;
      groups.set(id, current);
    });
    return [...groups.values()].sort((a, b) => b.assigned - a.assigned).slice(0, 8);
  }, [filteredTasks]);

  const departmentData = useMemo(() => {
    const groups = new Map();
    filteredTasks.forEach((task) => {
      const name = task.assignee?.departmentName || 'Department not assigned';
      groups.set(name, (groups.get(name) || 0) + 1);
    });
    return [...groups.entries()]
      .map(([name, tasksInDepartment]) => ({ name, tasks: tasksInDepartment }))
      .sort((a, b) => b.tasks - a.tasks)
      .slice(0, 8);
  }, [filteredTasks]);

  const completionTrend = useMemo(() => {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const days = period === '7' ? 7 : period === '30' ? 30 : 90;
    const bucketSize = period === '7' ? 1 : 7;
    const bucketCount = Math.ceil(days / bucketSize);
    const firstDay = new Date(today);
    firstDay.setDate(today.getDate() - days + 1);
    return Array.from({ length: bucketCount }, (_, index) => {
      const start = new Date(firstDay);
      start.setDate(firstDay.getDate() + index * bucketSize);
      const end = new Date(start);
      end.setDate(start.getDate() + bucketSize);
      const completed = tasks.filter((task) => {
        if (task.status !== 'APPROVED') return false;
        const completedAt = toDate(task.completedAt);
        return completedAt ? completedAt >= start && completedAt < end : false;
      }).length;
      return {
        date: period === '7'
          ? start.toLocaleDateString(undefined, { weekday: 'short' })
          : start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        completed,
      };
    });
  }, [tasks, now, period]);

  const pending = filteredTasks.filter(
    (task) => !['APPROVED', 'CANCELLED'].includes(task.status)
  ).length;
  const dueToday = filteredTasks.filter((task) => {
    if (!task.dueDate || ['APPROVED', 'CANCELLED'].includes(task.status)) return false;
    return String(task.dueDate).slice(0, 10) === dayKey(new Date(now));
  }).length;
  const assignedEmployeeCount = assignees.length || new Set(
    filteredTasks.map((task) => task.assignee?.id).filter(Boolean).map(String)
  ).size;
  const statCards = role === 'EMPLOYEE'
    ? [
        { label: 'My tasks', value: summary.total, tone: '#DBEAFE', color: '#356FAF' },
        { label: 'Completed', value: summary.completed, tone: '#DCFCE7', color: '#15803D' },
        { label: 'Pending', value: pending, tone: '#FEF3C7', color: '#B45309' },
        { label: 'In progress', value: summary.inProgress, tone: '#DCEFEA', color: '#2D7A6B' },
        { label: 'Overdue', value: summary.overdue, tone: '#FEE2E2', color: '#DC2626' },
        { label: 'Due today', value: dueToday, tone: '#DBEAFE', color: '#356FAF' },
      ]
    : role === 'TEAM_LEAD'
      ? [
          { label: 'Assigned employees', value: assignedEmployeeCount, tone: '#DBEAFE', color: '#356FAF' },
          { label: 'Assigned tasks', value: summary.total, tone: '#E2EAF4', color: '#64748B' },
          { label: 'Completed', value: summary.completed, tone: '#DCFCE7', color: '#15803D' },
          { label: 'Pending', value: pending, tone: '#FEF3C7', color: '#B45309' },
          { label: 'Overdue', value: summary.overdue, tone: '#FEE2E2', color: '#DC2626' },
          { label: 'Due today', value: dueToday, tone: '#DBEAFE', color: '#356FAF' },
        ]
      : [
          { label: 'Assigned tasks', value: summary.total, tone: '#DBEAFE', color: '#356FAF' },
          { label: 'Completed', value: summary.completed, tone: '#DCFCE7', color: '#15803D' },
          { label: 'Pending', value: pending, tone: '#FEF3C7', color: '#B45309' },
          { label: 'Overdue', value: summary.overdue, tone: '#FEE2E2', color: '#DC2626' },
        ];

  return (
    <Stack spacing={2} aria-label="Task analytics">
      <Grid container spacing={1.5}>
        {statCards.map((item) => (
          <Grid item xs={6} md={statCards.length === 6 ? 2 : 3} key={item.label}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                  <Box>
                    <Typography variant="body2" color="text.secondary" fontWeight={600}>{item.label}</Typography>
                    <Typography variant="h5" fontWeight={750} sx={{ mt: 0.5 }}>{item.value.toLocaleString()}</Typography>
                  </Box>
                  <Box sx={{ width: 10, height: 36, borderRadius: 2, bgcolor: item.tone, borderLeft: `3px solid ${item.color}` }} />
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={1.5}>
        <Grid item xs={12} lg={7}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>Task completion trend</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {period === '7' ? 'Daily completions over the last 7 days' : period === '30' ? 'Weekly completions over the last 30 days' : 'Recent completions over the last 90 days'}
                  </Typography>
                </Box>
                <TextField
                  select
                  size="small"
                  label="Assignment period"
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  sx={{ minWidth: 170 }}
                >
                  <MenuItem value="7">Last 7 days</MenuItem>
                  <MenuItem value="30">Last 30 days</MenuItem>
                  <MenuItem value="all">All assignments</MenuItem>
                </TextField>
              </Stack>
              <Box sx={{ width: '100%', height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={completionTrend} margin={{ top: 10, right: 12, bottom: 0, left: -20 }}>
                    <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="completed" name="Completed" fill="#15803D" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} lg={5}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>Current task status</Typography>
              <Typography variant="body2" color="text.secondary">Assignments within the selected period</Typography>
              {statusData.length ? (
                <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" spacing={2} sx={{ mt: 1 }}>
                  <Box sx={{ width: { xs: '100%', sm: '56%' }, height: 200 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={2}>
                          {statusData.map((item) => <Cell key={item.status} fill={item.color} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </Box>
                  <Stack spacing={0.75} sx={{ width: '100%' }}>
                    {statusData.map((item) => (
                      <Stack key={item.status} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                        <Stack direction="row" alignItems="center" spacing={0.75}>
                          <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: item.color }} />
                          <Typography variant="body2" color="text.secondary">{item.name}</Typography>
                        </Stack>
                        <Typography variant="body2" fontWeight={700}>{item.value}</Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Stack>
              ) : (
                <Box sx={{ display: 'grid', placeItems: 'center', height: 200 }}>
                  <Typography variant="body2" color="text.secondary">No task assignments in this period.</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
        {role !== 'EMPLOYEE' && (
          <Grid container spacing={1.5}>
            <Grid item xs={12} lg={6}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="subtitle1" fontWeight={700}>Project progress</Typography>
                  <Typography variant="body2" color="text.secondary">Approved assignments compared with total assigned work</Typography>
                  {projectData.length ? (
                    <Box sx={{ width: '100%', height: Math.max(220, projectData.length * 38), mt: 1 }}>
                      <ResponsiveContainer>
                        <BarChart data={projectData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 12 }}>
                          <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                          <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="assigned" name="Assigned" fill="#DBEAFE" radius={[0, 4, 4, 0]} />
                          <Bar dataKey="completed" name="Completed" fill="#15803D" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </Box>
                  ) : <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No project assignments in this period.</Typography>}
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} lg={6}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="subtitle1" fontWeight={700}>Department task distribution</Typography>
                  <Typography variant="body2" color="text.secondary">Task assignments grouped by assignee department</Typography>
                  {departmentData.length ? (
                    <Box sx={{ width: '100%', height: Math.max(220, departmentData.length * 38), mt: 1 }}>
                      <ResponsiveContainer>
                        <BarChart data={departmentData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 12 }}>
                          <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                          <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="tasks" name="Tasks" fill="#5B8FC7" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </Box>
                  ) : <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No department assignments in this period.</Typography>}
                </CardContent>
              </Card>
            </Grid>
            {['ADMIN', 'MANAGER', 'TEAM_LEAD'].includes(role) && (
              <Grid item xs={12}>
                <Card variant="outlined">
                  <CardContent sx={{ p: 2 }}>
                    <Typography variant="subtitle1" fontWeight={700}>Employee performance</Typography>
                    <Typography variant="body2" color="text.secondary">Assigned and approved tasks by employee</Typography>
                    {employeeData.length ? (
                      <Box sx={{ width: '100%', height: Math.max(220, employeeData.length * 38), mt: 1 }}>
                        <ResponsiveContainer>
                          <BarChart data={employeeData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 12 }}>
                            <CartesianGrid stroke="#E8EDF3" strokeDasharray="3 3" horizontal={false} />
                            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                            <YAxis type="category" dataKey="name" width={140} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                            <Tooltip />
                            <Bar dataKey="assigned" name="Assigned" fill="#DBEAFE" radius={[0, 4, 4, 0]} />
                            <Bar dataKey="completed" name="Completed" fill="#15803D" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </Box>
                    ) : <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No employee assignments in this period.</Typography>}
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid>
        )}
    </Stack>
  );
}
