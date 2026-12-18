/**
 * UpcomingDeadlinesWidget.jsx
 *
 * "Upcoming deadlines – next 7 days" widget.
 * Fetches /api/calendar with a 7-day window and renders a compact list.
 * Works on every role's dashboard; the backend handles scoping automatically.
 *
 * Usage:
 *   <UpcomingDeadlinesWidget />
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box, Card, CardContent, Chip, CircularProgress,
  Divider, Stack, Typography,
} from '@mui/material';
import { Calendar, AlertCircle } from 'lucide-react';
import api from '../api/client';

const COLOR_DOT = {
  red:    '#EF4444',
  orange: '#F59E0B',
  blue:   '#3B82F6',
  green:  '#22C55E',
  grey:   '#94A3B8',
};

const COLOR_BG = {
  red:    { bg:'#FEE2E2', color:'#B91C1C' },
  orange: { bg:'#FEF3C7', color:'#B45309' },
  blue:   { bg:'#DBEAFE', color:'#1D4ED8' },
  green:  { bg:'#DCFCE7', color:'#15803D' },
  grey:   { bg:'#F1F5F9', color:'#64748B' },
};

function isoDate(d) {
  if (!d) return null;
  const dt = new Date(d); if (isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0,10);
}

function addDays(d, n) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}

function formatShort(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN',
      { day:'2-digit', month:'short' });
  } catch { return dateStr; }
}

export default function UpcomingDeadlinesWidget() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const today = new Date(); today.setHours(0,0,0,0);
      const from  = isoDate(today);
      const to    = isoDate(addDays(today, 7));
      const { data } = await api.get(`/calendar?from=${from}&to=${to}`);
      if (data.success) {
        // Sort: overdue first, then by date, limit to 8
        const sorted = (data.data.events || [])
          .sort((a, b) => {
            const order = { red:0, orange:1, blue:2, green:3, grey:4 };
            const co = (order[a.color]??2) - (order[b.color]??2);
            if (co !== 0) return co;
            return (a.start || '').localeCompare(b.start || '');
          })
          .slice(0, 8);
        setEvents(sorted);
      } else {
        setError(data.message || 'Could not load deadlines.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load deadlines.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <Card variant="outlined" sx={{
      borderRadius:'12px',
      boxShadow:'0 3px 12px rgba(30,41,59,.05)',
      height:'100%',
    }}>
      <CardContent sx={{ p:2, '&:last-child':{ pb:2 } }}>
        {/* Header */}
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb:1.5 }}>
          <Box>
            <Typography variant="subtitle1" fontWeight={750}>Upcoming deadlines</Typography>
            <Typography variant="body2" color="text.secondary">Next 7 days</Typography>
          </Box>
          <Box sx={{ display:'flex', alignItems:'center', gap:0.75 }}>
            {[
              { color:'red',   label:'Overdue' },
              { color:'orange',label:'Today'   },
              { color:'blue',  label:'Soon'    },
            ].map(({ color, label }) => (
              <Chip key={color} size="small" label={label} sx={{
                height:20, fontSize:10, fontWeight:700,
                bgcolor: COLOR_BG[color].bg,
                color:   COLOR_BG[color].color,
              }} />
            ))}
          </Box>
        </Stack>

        <Divider sx={{ mb:1.5 }} />

        {/* Body */}
        {loading ? (
          <Box sx={{ display:'flex', justifyContent:'center', py:3 }}>
            <CircularProgress size={20} />
          </Box>
        ) : error ? (
          <Box sx={{ display:'flex', gap:1, alignItems:'center', py:2, color:'error.main' }}>
            <AlertCircle size={14} />
            <Typography variant="caption">{error}</Typography>
          </Box>
        ) : events.length === 0 ? (
          <Box sx={{ py:4, textAlign:'center', color:'text.secondary' }}>
            <Calendar size={24} style={{ display:'block', margin:'0 auto 8px', opacity:0.35 }} />
            <Typography variant="body2">No deadlines in the next 7 days.</Typography>
          </Box>
        ) : (
          <Stack spacing={0.75}>
            {events.map(ev => {
              const dot  = COLOR_DOT[ev.color]  || COLOR_DOT.blue;
              const badge = COLOR_BG[ev.color]  || COLOR_BG.blue;
              return (
                <Box key={ev.id} sx={{
                  display:'flex', alignItems:'center', gap:1.25,
                  p:1, border:'1px dashed', borderColor:'divider',
                  borderRadius:'9px', cursor:'default',
                }}>
                  {/* Date box */}
                  <Box sx={{
                    width:44, minWidth:44, p:0.65, textAlign:'center',
                    borderRadius:'8px', bgcolor:badge.bg, color:badge.color,
                  }}>
                    <Typography variant="caption" display="block" fontWeight={800}>
                      {ev.start ? new Date(ev.start+'T00:00:00').getDate() : '—'}
                    </Typography>
                    <Typography variant="caption" display="block" fontSize={9} fontWeight={700}>
                      {ev.start
                        ? new Date(ev.start+'T00:00:00').toLocaleDateString(undefined,{month:'short'}).toUpperCase()
                        : 'DATE'}
                    </Typography>
                  </Box>

                  {/* Title + meta */}
                  <Box sx={{ flex:1, minWidth:0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      {ev.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {ev.assigneeName || 'Unassigned'}
                      {ev.projectTitle ? ` · ${ev.projectTitle}` : ''}
                    </Typography>
                  </Box>

                  {/* Priority dot */}
                  {ev.priority && (
                    <Box sx={{ width:8, height:8, borderRadius:'50%', flexShrink:0,
                      bgcolor: ev.priority==='urgent'?'#EF4444':ev.priority==='high'?'#F97316':
                                ev.priority==='medium'?'#F59E0B':'#22C55E' }} />
                  )}
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
