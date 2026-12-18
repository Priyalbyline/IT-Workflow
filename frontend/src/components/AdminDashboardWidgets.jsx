import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

const palette = {
  blue: { main: '#3454D1', soft: '#EEF2FF' },
  violet: { main: '#7C3AED', soft: '#F3E8FF' },
  amber: { main: '#D97706', soft: '#FEF3C7' },
  teal: { main: '#0891B2', soft: '#CFFAFE' },
  green: { main: '#25B865', soft: '#DCFCE7' },
  red: { main: '#D13B4C', soft: '#FEE2E2' },
  slate: { main: '#64748B', soft: '#F1F5F9' },
};

const statusColor = (status) => {
  const key = String(status || '').toLowerCase();
  if (['approved', 'completed', 'done'].includes(key)) return { bg: '#DCFCE7', color: '#15803D' };
  if (['overdue', 'revision_required', 'rejected'].includes(key)) return { bg: '#FEE2E2', color: '#B91C1C' };
  if (['submitted', 'pending', 'on_hold'].includes(key)) return { bg: '#FEF3C7', color: '#B45309' };
  return { bg: '#DBEAFE', color: '#3454D1' };
};

const initials = (name = '') =>
  String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'U';

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
};

function WidgetCard({ title, subtitle, children, action }) {
  return (
    <Card variant="outlined" sx={{ height: '100%', borderRadius: '12px', boxShadow: '0 3px 12px rgba(30,41,59,.05)' }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 1.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight={750}>{title}</Typography>
            {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{subtitle}</Typography>}
          </Box>
          {action}
        </Stack>
        {children}
      </CardContent>
    </Card>
  );
}

export function StatCard({ title, value, subtitle, color = 'blue', progress, icon: Icon }) {
  const tone = palette[color] || palette.blue;
  return (
    <Card variant="outlined" sx={{ height: '100%', borderRadius: '12px', boxShadow: '0 2px 8px rgba(30,41,59,.045)', transition: 'box-shadow 160ms ease, transform 160ms ease', '&:hover': { boxShadow: '0 7px 18px rgba(30,41,59,.09)', transform: 'translateY(-1px)' } }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 1.75 } }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Typography variant="body2" color="text.secondary" fontWeight={650} noWrap>{title}</Typography>
          <Box aria-hidden="true" sx={{ width: 34, height: 34, borderRadius: '9px', bgcolor: tone.soft, display: 'grid', placeItems: 'center', color: tone.main }}>
            {Icon && <Icon size={17} />}
          </Box>
        </Stack>
        <Typography variant="h4" sx={{ fontSize: 27, fontWeight: 800, mt: 1, lineHeight: 1.1 }}>{value}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: 0.5 }}>{subtitle}</Typography>
        {progress !== undefined && (
          <LinearProgress
            variant="determinate"
            value={Math.max(0, Math.min(100, progress))}
            sx={{ mt: 1.5, height: 3, borderRadius: 99, bgcolor: '#E8EDF5', '& .MuiLinearProgress-bar': { bgcolor: tone.main, borderRadius: 99 } }}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function ComboChartCard({ data = [], summary = [] }) {
  return (
    <WidgetCard title="Task activity" subtitle="Assignments and approvals · last 7 days">
      <Box sx={{ width: '100%', height: 228 }}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="#E7EAF1" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="assigned" name="Assigned" fill="#D9DFF5" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Line type="monotone" dataKey="completed" name="Completed" stroke="#3454D1" strokeWidth={2.5} dot={{ r: 3, fill: '#3454D1' }} activeDot={{ r: 5 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      {summary.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1, mt: 1.5 }}>
          {summary.map((item) => (
            <Box key={item.label} sx={{ p: 1, border: '1px dashed #D9DFEA', borderRadius: '9px', bgcolor: '#FBFCFE' }}>
              <Typography variant="caption" color="text.secondary" noWrap display="block">{item.label}</Typography>
              <Typography variant="subtitle1" fontWeight={750}>{item.value}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </WidgetCard>
  );
}

export function ProjectHighlightsCard({ projects = [], error = '' }) {
  const activeCount = projects.filter((project) => ['planning', 'in_progress'].includes(String(project.status).toLowerCase())).length;
  return (
    <Card variant="outlined" sx={{ height: '100%', overflow: 'hidden', borderRadius: '12px', boxShadow: '0 3px 12px rgba(30,41,59,.05)' }}>
      <Box sx={{ p: 2.25, color: '#fff', bgcolor: '#3454D1' }}>
        <Typography variant="overline" sx={{ letterSpacing: '.08em', opacity: 0.8 }}>Project portfolio</Typography>
        <Stack direction="row" alignItems="baseline" spacing={1}>
          <Typography variant="h4" fontWeight={800}>{activeCount.toLocaleString()}</Typography>
          <Typography variant="body2" sx={{ opacity: 0.86 }}>active projects</Typography>
        </Stack>
        <Typography variant="caption" sx={{ opacity: 0.78 }}>{projects.length.toLocaleString()} projects in the workspace</Typography>
      </Box>
      <Box sx={{ p: 2 }}>
        <Typography variant="subtitle2" fontWeight={750} sx={{ mb: 0.5 }}>Project progress</Typography>
        {error ? <Alert severity="error">{error}</Alert> : projects.length ? (
          <Stack divider={<Box sx={{ borderBottom: '1px dashed #E2E8F0' }} />} spacing={0}>
            {[...projects].sort((a, b) => Number(b.progress || 0) - Number(a.progress || 0)).slice(0, 4).map((project) => (
              <Box key={project.project_id || project.id} sx={{ py: 1.1 }}>
                <Stack direction="row" justifyContent="space-between" spacing={1}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>{project.project_name || project.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {project.total_tasks || project.task_count || 0} tasks{(project.manager_name || project.owner) ? ` · ${project.manager_name || project.owner}` : ''}
                    </Typography>
                  </Box>
                  <Chip size="small" label={String(project.status || '').replace(/_/g, ' ')} sx={{ height: 22, bgcolor: statusColor(project.status).bg, color: statusColor(project.status).color, textTransform: 'capitalize', fontWeight: 650 }} />
                </Stack>
                <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, Number(project.progress) || 0))} sx={{ mt: 0.8, height: 4, borderRadius: 99, bgcolor: '#E9EDF5', '& .MuiLinearProgress-bar': { bgcolor: '#3454D1', borderRadius: 99 } }} />
              </Box>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>No project records available.</Typography>
        )}
      </Box>
    </Card>
  );
}

export function MiniSparklineCard({ title, subtitle, value, data = [], color = 'blue' }) {
  const tone = palette[color] || palette.blue;
  const gradientId = `spark-${useId().replace(/:/g, '')}`;
  return (
    <Card variant="outlined" sx={{ height: '100%', borderRadius: '12px', boxShadow: '0 2px 8px rgba(30,41,59,.045)' }}>
      <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary" fontWeight={650} noWrap>{title}</Typography>
            <Typography variant="h5" fontWeight={800} sx={{ mt: 0.4 }}>{value.toLocaleString()}</Typography>
          </Box>
          <Typography variant="caption" sx={{ px: 0.8, py: 0.35, borderRadius: 99, bgcolor: tone.soft, color: tone.main, fontWeight: 700, whiteSpace: 'nowrap' }}>
            7 days
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
        <Box sx={{ width: '100%', height: 48, mt: 0.5 }}>
          <ResponsiveContainer>
            <AreaChart data={data}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tone.main} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={tone.main} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <Tooltip />
              <Area type="monotone" dataKey="value" stroke={tone.main} strokeWidth={2} fill={`url(#${gradientId})`} />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      </CardContent>
    </Card>
  );
}

export function DonutOverviewCard({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <WidgetCard title="Task status overview" subtitle="Current assignment distribution">
      {total ? (
        <>
          <Box sx={{ width: '100%', height: 208 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {data.map((item) => <Cell key={item.name} fill={item.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 0.75 }}>
            {data.map((item) => (
              <Stack key={item.name} direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0, p: 0.7, border: '1px dashed #D9DFEA', borderRadius: '8px' }}>
                <Box sx={{ flexShrink: 0, width: 7, height: 7, borderRadius: '50%', bgcolor: item.color }} />
                <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1 }}>{item.name}</Typography>
                <Typography variant="caption" fontWeight={750}>{item.value}</Typography>
              </Stack>
            ))}
          </Box>
        </>
      ) : <Typography variant="body2" color="text.secondary" sx={{ py: 8, textAlign: 'center' }}>No task assignment data available.</Typography>}
    </WidgetCard>
  );
}

export function RecentActivityTable({ activity = [], error = '', periodLabel = 'All time' }) {
  return (
    <WidgetCard title="Recent activity" subtitle={`Latest actions across the workspace · ${periodLabel}`}>
      {error ? <Alert severity="error">{error}</Alert> : activity.length ? (
        <TableContainer>
          <Table size="small" aria-label="Recent activity">
            <TableHead>
              <TableRow>
                <TableCell>User</TableCell>
                <TableCell>Activity</TableCell>
                <TableCell>Timestamp</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {activity.map((item, index) => {
                const badge = statusColor(item.action);
                return (
                  <TableRow key={item.id} hover sx={{ '&:nth-of-type(even)': { bgcolor: '#F8FAFC' } }}>
                    <TableCell sx={{ py: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Avatar sx={{ width: 29, height: 29, bgcolor: index % 2 ? '#E6EDFF' : '#E5F6F1', color: index % 2 ? '#3454D1' : '#13865A', fontSize: 10, fontWeight: 750 }}>
                          {initials(item.actor)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={700} noWrap>{item.actor}</Typography>
                          <Typography variant="caption" color="text.secondary" noWrap>{item.subject || 'Task update'}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">Status changed</Typography>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography variant="caption" color="text.secondary">{formatDate(item.changed_at)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={String(item.action || '').replace(/_/g, ' ')} sx={{ height: 22, bgcolor: badge.bg, color: badge.color, fontWeight: 700, textTransform: 'capitalize' }} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No recent activity for this period.</Typography>
      )}
    </WidgetCard>
  );
}

export function ScheduleCard({ tasks = [] }) {
  return (
    <WidgetCard title="Upcoming deadlines" subtitle="Assigned tasks with the next due dates">
      {tasks.length ? (
        <Stack spacing={1}>
          {tasks.slice(0, 6).map((task) => {
            const date = task.dueDate ? new Date(task.dueDate) : null;
            const badge = statusColor(task.status);
            return (
              <Box key={`${task.id}-${task.assignmentId || ''}`} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, border: '1px dashed #D9DFEA', borderRadius: '9px' }}>
                <Box sx={{ width: 44, minWidth: 44, p: 0.65, textAlign: 'center', borderRadius: '8px', bgcolor: badge.bg, color: badge.color }}>
                  <Typography variant="caption" display="block" fontWeight={800}>{date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { day: '2-digit' }) : '—'}</Typography>
                  <Typography variant="caption" display="block" fontSize={9} fontWeight={700}>{date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase() : 'DATE'}</Typography>
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" fontWeight={700} noWrap>{task.title}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {task.assignee?.name || 'Unassigned'} · {task.project?.title || 'No project'}
                  </Typography>
                </Box>
                <Chip size="small" label={String(task.priority || 'medium').toLowerCase()} sx={{ height: 21, bgcolor: '#F1F5F9', color: '#475569', textTransform: 'capitalize' }} />
              </Box>
            );
          })}
        </Stack>
      ) : <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>No upcoming task deadlines.</Typography>}
    </WidgetCard>
  );
}
