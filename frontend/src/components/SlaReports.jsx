import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  TextField,
} from '@mui/material';
import { AlertTriangle, CheckCircle2, Clock3, Edit2, RefreshCw, Timer } from 'lucide-react';
import api from '../api/client';
import { formatSlaCountdown } from '../utils/sla';

const stateColors = {
  within: 'success',
  met: 'success',
  approaching: 'warning',
  breached: 'error',
  overdue: 'error',
  upcoming: 'info',
  closed: 'default',
  no_deadline: 'default',
  unconfigured: 'default',
};

const humanize = (value) => String(value || '').replace(/_/g, ' ');

const SummaryCard = ({ title, value, caption, icon: Icon, tone }) => (
  <Card variant="outlined" sx={{ height: '100%' }}>
    <CardContent sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
      <Box>
        <Typography variant="body2" color="text.secondary" fontWeight={600}>{title}</Typography>
        <Typography variant="h4" fontWeight={750} sx={{ mt: 0.75 }}>{value}</Typography>
        <Typography variant="caption" color="text.secondary">{caption}</Typography>
      </Box>
      <Box sx={{ width: 38, height: 38, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: tone, color: 'primary.main', flexShrink: 0 }}>
        <Icon size={19} />
      </Box>
    </CardContent>
  </Card>
);

const BreakdownTable = ({ title, rows }) => (
  <Card variant="outlined" sx={{ minWidth: 0 }}>
    <CardContent sx={{ pb: 1 }}>
      <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>
    </CardContent>
    <TableContainer sx={{ maxHeight: 340 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>{title === 'Department SLA' ? 'Department' : 'Employee'}</TableCell>
            <TableCell align="right">Tasks</TableCell>
            <TableCell align="right">Within SLA</TableCell>
            <TableCell align="right">Overdue</TableCell>
            <TableCell align="right">Compliance</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={`${title}-${row.name}`} hover>
              <TableCell sx={{ fontWeight: 600 }}>{row.name}</TableCell>
              <TableCell align="right">{row.totalTasks}</TableCell>
              <TableCell align="right">{row.withinSla}</TableCell>
              <TableCell align="right">{row.overdueTasks}</TableCell>
              <TableCell align="right">{row.compliancePercentage}%</TableCell>
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={5} align="center">
                <Typography variant="body2" color="text.secondary">No report data yet.</Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  </Card>
);

export default function SlaReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [editingTask, setEditingTask] = useState(null);
  const [savingSchedule, setSavingSchedule] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/sla/reports');
      setReport(response.data.data);
      setNow(Date.now());
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load SLA reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const summary = report?.summary || {};

  const saveSchedule = async (event) => {
    event.preventDefault();
    if (!editingTask) return;
    setSavingSchedule(true);
    setError('');
    try {
      await api.patch(`/tasks/${editingTask.taskId}/sla`, {
        startDate: editingTask.startDate,
        dueDate: editingTask.deadline,
        slaDurationHours: editingTask.slaDurationHours || null,
      });
      setEditingTask(null);
      await loadReport();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update the task schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  return (
    <Stack spacing={2.5} sx={{ width: 'min(100%, 1500px)', mx: 'auto' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={1.5}>
        <Box>
          <Typography variant="h5" fontWeight={750}>SLA &amp; deadline management</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Calendar-hour SLAs start when a task is assigned. Task deadlines expire at the end of the displayed date.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={<RefreshCw size={15} />}
          onClick={loadReport}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {loading && !report && (
        <Box role="status" sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={28} />
        </Box>
      )}

      {report && (
        <>
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6} lg={3}>
              <SummaryCard title="Within SLA" value={summary.withinSla || 0} caption="Configured tasks not yet breached" icon={CheckCircle2} tone="#DCFCE7" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <SummaryCard title="Approaching deadlines" value={summary.approachingDeadlines || 0} caption="Due today or tomorrow" icon={Clock3} tone="#FEF3C7" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <SummaryCard title="Overdue tasks" value={summary.overdueTasks || 0} caption="Open tasks past their due date" icon={AlertTriangle} tone="#FEE2E2" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <SummaryCard title="SLA compliance" value={`${summary.compliancePercentage || 0}%`} caption={`${summary.submittedWithSla || 0} submitted tasks with SLA`} icon={Timer} tone="#DBEAFE" />
            </Grid>
          </Grid>

          <Card variant="outlined" sx={{ overflow: 'hidden' }}>
            <CardContent sx={{ pb: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>Task deadlines</Typography>
              <Typography variant="caption" color="text.secondary">
                SLA compliance is based on the first submission time; tasks without an SLA are excluded from compliance calculations.
              </Typography>
            </CardContent>
            <TableContainer sx={{ maxHeight: 520 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>Task / project</TableCell>
                    <TableCell>Assignee</TableCell>
                    <TableCell>Department</TableCell>
                    <TableCell>Priority</TableCell>
                    <TableCell>Deadline</TableCell>
                    <TableCell>SLA</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Manage</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.tasks.map((task) => {
                    const isClosed = task.deadlineStatus === 'closed';
                    return (
                      <TableRow key={task.id} hover>
                        <TableCell sx={{ minWidth: 180 }}>
                          <Typography variant="body2" fontWeight={650}>{task.title}</Typography>
                          <Typography variant="caption" color="text.secondary">{task.project || '—'}</Typography>
                        </TableCell>
                        <TableCell>{task.employee.name}</TableCell>
                        <TableCell>{task.department.name}</TableCell>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{task.priority}</TableCell>
                        <TableCell sx={{ minWidth: 150 }}>
                          <Typography variant="body2">{task.deadline || 'Not set'}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Started: {task.startDate || 'Not set'}
                          </Typography>
                          {!isClosed && task.deadlineDueAtMs && (
                            <Typography variant="caption" color={task.deadlineStatus === 'overdue' ? 'error.main' : 'text.secondary'}>
                              {formatSlaCountdown(task.deadlineDueAtMs, now)}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ minWidth: 150 }}>
                          {task.slaDueAtMs ? (
                            <>
                              <Typography variant="body2">{task.slaDurationHours}h target</Typography>
                              {!isClosed && (
                                <Typography variant="caption" color={task.slaStatus === 'breached' ? 'error.main' : 'text.secondary'}>
                                  {formatSlaCountdown(task.slaDueAtMs, now)}
                                </Typography>
                              )}
                            </>
                          ) : <Typography variant="caption" color="text.secondary">Not configured</Typography>}
                        </TableCell>
                        <TableCell>
                          <Stack spacing={0.5} alignItems="flex-start">
                            <Chip size="small" color={stateColors[task.deadlineStatus] || 'default'} label={humanize(task.deadlineStatus)} />
                            <Chip size="small" variant="outlined" color={stateColors[task.slaStatus] || 'default'} label={`SLA ${humanize(task.slaStatus)}`} />
                          </Stack>
                        </TableCell>
                        <TableCell>
                          {!isClosed && (
                            <Button
                              size="small"
                              startIcon={<Edit2 size={14} />}
                              onClick={() => setEditingTask({
                                taskId: task.taskId,
                                title: task.title,
                                startDate: task.startDate || '',
                                deadline: task.deadline || '',
                                slaDurationHours: task.slaDurationHours || '',
                              })}
                            >
                              Edit
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!report.tasks.length && (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">No assigned tasks are available in this scope.</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          <Grid container spacing={2}>
            <Grid item xs={12} lg={6}>
              <BreakdownTable title="Department SLA" rows={report.departments} />
            </Grid>
            <Grid item xs={12} lg={6}>
              <BreakdownTable title="Employee SLA" rows={report.employees} />
            </Grid>
          </Grid>
        </>
      )}

      <Dialog
        open={Boolean(editingTask)}
        onClose={() => !savingSchedule && setEditingTask(null)}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={saveSchedule}>
          <DialogTitle>Update task schedule</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {editingTask?.title}
            </Typography>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <TextField
                label="Start date"
                type="date"
                value={editingTask?.startDate || ''}
                onChange={(event) => setEditingTask((current) => ({ ...current, startDate: event.target.value }))}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="Deadline"
                type="date"
                value={editingTask?.deadline || ''}
                onChange={(event) => setEditingTask((current) => ({ ...current, deadline: event.target.value }))}
                inputProps={{ min: editingTask?.startDate || undefined }}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="SLA duration (calendar hours from assignment)"
                type="number"
                value={editingTask?.slaDurationHours || ''}
                onChange={(event) => setEditingTask((current) => ({ ...current, slaDurationHours: event.target.value }))}
                inputProps={{ min: 1, max: 8760, step: 1 }}
                helperText="Leave blank to remove SLA tracking for this task."
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setEditingTask(null)} disabled={savingSchedule}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={savingSchedule || Boolean(
                editingTask?.startDate &&
                editingTask?.deadline &&
                editingTask.startDate > editingTask.deadline
              )}
            >
              {savingSchedule ? 'Saving…' : 'Save schedule'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  );
}
