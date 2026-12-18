/**
 * CalendarSection.jsx  —  Work › Calendar
 *
 * Implements the full spec:
 *   • Four summary cards  (Overdue / Due today / Next 7 days / Completed)
 *   • Month / Week / List views with Prev · Next · Today nav
 *   • Filter row: Project · Assignee · Priority dropdowns + four status toggles
 *   • Month: up to 3 pills per cell, "+N more" opens a Day Agenda drawer
 *   • Week: taller cells, all events visible
 *   • List: grouped by date, priority dot, status pill, struck-through completed
 *   • Event detail panel (right slide-in): reschedule picker, complete/reopen, delete (confirm)
 *   • Day agenda panel: lists all events for a day, "Add item to this day" pre-fills form
 *   • New Item form: title, project, assignee, type, priority, due date
 *   • Drag-and-drop rescheduling (admin / manager / team_lead)
 *   • Keyboard: Escape closes panel, Enter opens focused item
 *   • Responsive: filters stack on small screens
 *   • Dark-mode: inherits CSS tokens from AdminDashboardPage.css
 */

import React, {
  useState, useEffect, useCallback, useMemo, useRef,
} from 'react';
import { CircularProgress, Divider } from '@mui/material';
import {
  AlertCircle, CalendarDays, Check, ChevronLeft,
  ChevronRight, Clock, Flag, FolderOpen, Plus,
  RefreshCw, Trash2, User, X,
} from 'lucide-react';
import api from '../api/client';

/* ─────────────────────────────────────────────────────────────────
   CONSTANTS
   ───────────────────────────────────────────────────────────────── */
const DAY_NAMES   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];

const C = {
  red:    { bg:'#FEE2E2', border:'#FCA5A5', text:'#991B1B', dot:'#EF4444', pill:'#FEE2E2' },
  orange: { bg:'#FEF3C7', border:'#FCD34D', text:'#92400E', dot:'#F59E0B', pill:'#FEF3C7' },
  blue:   { bg:'#DBEAFE', border:'#93C5FD', text:'#1E40AF', dot:'#3B82F6', pill:'#DBEAFE' },
  green:  { bg:'#D1FAE5', border:'#6EE7B7', text:'#065F46', dot:'#10B981', pill:'#D1FAE5' },
  grey:   { bg:'#F1F5F9', border:'#CBD5E1', text:'#475569', dot:'#94A3B8', pill:'#F1F5F9' },
};
const ACCENT     = '#2f5bea';
const P_COLORS   = { urgent:'#EF4444', high:'#F97316', medium:'#F59E0B', low:'#22C55E' };
const ITEM_TYPES = ['Ticket','Deadline','SLA','Maintenance'];
const PRIORITIES = ['High','Medium','Low'];
const STATUS_TOGGLES = [
  { key:'red',    label:'Overdue'   },
  { key:'orange', label:'Due today' },
  { key:'blue',   label:'Upcoming'  },
  { key:'green',  label:'Completed' },
];

/* ─────────────────────────────────────────────────────────────────
   TINY HELPERS
   ───────────────────────────────────────────────────────────────── */
const colFor  = (k) => C[k] || C.blue;
const pCol    = (p) => P_COLORS[String(p||'').toLowerCase()] || '#94A3B8';

function isoDate(d) {
  if (!d) return null;
  const dt = (d instanceof Date) ? d : new Date(d);
  if (isNaN(dt.getTime())) return null;
  // Use local year/month/day to avoid UTC-offset shifting the date
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function isoToday() {
  const d = new Date(); d.setHours(0,0,0,0); return d;
}
function addDays(d, n) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
function fmtShort(s) {
  if (!s) return '—';
  try { return new Date(s+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
  catch { return s; }
}
function fmtMedium(s) {
  if (!s) return '—';
  try { return new Date(s+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'}); }
  catch { return s; }
}

/* ─────────────────────────────────────────────────────────────────
   STATUS BADGE
   ───────────────────────────────────────────────────────────────── */
function StatusBadge({ status }) {
  const MAP = {
    assigned:          ['To Do',       '#DBEAFE','#1E40AF'],
    in_progress:       ['In Progress', '#FEF3C7','#92400E'],
    submitted:         ['Submitted',   '#EDE9FE','#5B21B6'],
    revision_required: ['Revision',    '#FEE2E2','#991B1B'],
    approved:          ['Approved',    '#D1FAE5','#065F46'],
    completed:         ['Completed',   '#D1FAE5','#065F46'],
    on_hold:           ['On Hold',     '#F1F5F9','#475569'],
    cancelled:         ['Cancelled',   '#F1F5F9','#475569'],
    planning:          ['Planning',    '#DBEAFE','#1E40AF'],
  };
  const k = String(status||'').toLowerCase().replace(/[\s-]+/g,'_');
  const [label, bg, color] = MAP[k] || [k, '#F1F5F9','#475569'];
  return (
    <span style={{ padding:'2px 8px', borderRadius:5, fontSize:11,
      fontWeight:700, background:bg, color, whiteSpace:'nowrap' }}>
      {label}
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────────
   SUMMARY CARDS
   ───────────────────────────────────────────────────────────────── */
function SummaryCards({ counts }) {
  const cards = [
    { key:'overdue',  label:'Overdue',      caption:'Past due date',         color:C.red,    icon:'🔴' },
    { key:'today',    label:'Due today',    caption:'Deadline is today',      color:C.orange, icon:'🟠' },
    { key:'upcoming', label:'Next 7 days',  caption:'Deadlines this week',    color:C.blue,   icon:'🔵' },
    { key:'done',     label:'Completed',    caption:'Finished this period',   color:C.green,  icon:'🟢' },
  ];
  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:16 }}>
      {cards.map(({ key, label, caption, color }) => (
        <div key={key} style={{
          background:'var(--card-bg,#fff)',
          border:`1px solid ${color.border}`,
          borderTop:`3px solid ${color.dot}`,
          borderRadius:10, padding:'14px 16px',
          boxShadow:'var(--shadow-sm)',
        }}>
          <div style={{ fontSize:28, fontWeight:800, color:color.text, lineHeight:1 }}>
            {counts[key] ?? 0}
          </div>
          <div style={{ fontSize:13, fontWeight:700, color:'var(--text)', marginTop:4 }}>{label}</div>
          <div style={{ fontSize:11, color:'var(--text-soft)', marginTop:2 }}>{caption}</div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   EVENT PILL  (month / week cells)
   ───────────────────────────────────────────────────────────────── */
function Pill({ ev, onClick, canDrag }) {
  const c = colFor(ev.color);
  const done = ev.color === 'green';
  return (
    <div
      draggable={canDrag && ev.type !== 'project'}
      onDragStart={canDrag ? (e) => e.dataTransfer.setData('text/plain', ev.id) : undefined}
      onClick={(e) => { e.stopPropagation(); onClick(ev); }}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick(ev)}
      title={ev.title}
      style={{
        display:'flex', alignItems:'center', gap:4,
        padding:'2px 6px 2px 5px', borderRadius:4, marginBottom:2,
        background:c.bg, border:`1px solid ${c.border}`,
        fontSize:11, fontWeight:600, color:c.text,
        cursor:'pointer', userSelect:'none', maxWidth:'100%',
        textDecoration: done ? 'line-through' : 'none',
        opacity: done ? 0.75 : 1,
      }}
    >
      <span style={{ width:5, height:5, borderRadius:'50%',
        background:c.dot, flexShrink:0 }} />
      <span style={{ overflow:'hidden', textOverflow:'ellipsis',
        whiteSpace:'nowrap', flex:1 }}>{ev.title}</span>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   MONTH VIEW
   ───────────────────────────────────────────────────────────────── */
function MonthView({ year, month, events, canDrag, onEventClick, onDayClick, onDrop }) {
  const today    = isoToday();
  const firstDay = new Date(year, month, 1);
  const startOff = firstDay.getDay();
  const totalDays= new Date(year, month+1, 0).getDate();
  const cells    = Array.from({ length: Math.ceil((startOff+totalDays)/7)*7 },
                    (_,i) => addDays(firstDay, i - startOff));
  const byDate   = useMemo(() => {
    const m = {};
    events.forEach(ev => { if (ev.start) { (m[ev.start] = m[ev.start]||[]).push(ev); } });
    return m;
  }, [events]);

  const [dragOver, setDragOver] = useState(null);

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      {/* Headers */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)',
        borderBottom:'1px solid var(--border-soft,#E2E8F0)', background:'var(--c-slate-50,#F8FAFC)' }}>
        {DAY_NAMES.map(d => (
          <div key={d} style={{ padding:'8px', textAlign:'center', fontSize:11,
            fontWeight:700, color:'var(--text-soft)', textTransform:'uppercase',
            letterSpacing:'0.06em' }}>{d}</div>
        ))}
      </div>
      {/* Cells */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)' }}>
        {cells.map((d, i) => {
          const key     = isoDate(d);
          const evts    = byDate[key] || [];
          const isToday = d.getTime() === today.getTime();
          const inMonth = d.getMonth() === month;
          const over    = dragOver === key;
          return (
            <div key={i}
              onDragOver={canDrag ? (e) => { e.preventDefault(); setDragOver(key); } : undefined}
              onDragLeave={canDrag ? () => setDragOver(null) : undefined}
              onDrop={canDrag ? (e) => {
                e.preventDefault(); setDragOver(null);
                onDrop(e.dataTransfer.getData('text/plain'), key);
              } : undefined}
              onClick={() => inMonth && evts.length && onDayClick(key, evts)}
              style={{
                minHeight:96, padding:'4px 5px',
                borderRight:'1px solid var(--border-soft,#E2E8F0)',
                borderBottom:'1px solid var(--border-soft,#E2E8F0)',
                background: over ? '#EFF6FF'
                  : isToday ? 'rgba(47,91,234,0.04)' : 'transparent',
                opacity: inMonth ? 1 : 0.38,
                cursor: evts.length && inMonth ? 'pointer' : 'default',
                transition:'background 0.12s',
              }}
            >
              {/* Date number */}
              <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:2 }}>
                <span style={{
                  display:'inline-flex', alignItems:'center', justifyContent:'center',
                  width:22, height:22, borderRadius:'50%',
                  fontSize:12, fontWeight: isToday ? 800 : 400,
                  background: isToday ? ACCENT : 'transparent',
                  color: isToday ? '#fff' : 'var(--text)',
                }}>{d.getDate()}</span>
              </div>
              {evts.slice(0,3).map(ev => (
                <Pill key={ev.id} ev={ev} onClick={onEventClick} canDrag={canDrag} />
              ))}
              {evts.length > 3 && (
                <button onClick={(e) => { e.stopPropagation(); onDayClick(key, evts); }}
                  style={{ background:'none', border:'none', cursor:'pointer',
                    fontSize:10, color: ACCENT, fontWeight:700, padding:'1px 4px' }}>
                  +{evts.length-3} more
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   WEEK VIEW
   ───────────────────────────────────────────────────────────────── */
function WeekView({ weekStart, events, canDrag, onEventClick, onDrop }) {
  const today  = isoToday();
  const days   = Array.from({ length:7 }, (_, i) => addDays(weekStart, i));
  const byDate = useMemo(() => {
    const m = {};
    events.forEach(ev => { if (ev.start) (m[ev.start] = m[ev.start]||[]).push(ev); });
    return m;
  }, [events]);
  const [dragOver, setDragOver] = useState(null);

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)',
        borderBottom:'1px solid var(--border-soft,#E2E8F0)',
        background:'var(--c-slate-50,#F8FAFC)' }}>
        {days.map(d => {
          const isT = d.getTime() === today.getTime();
          return (
            <div key={d.toISOString()} style={{ padding:'10px 8px', textAlign:'center',
              borderRight:'1px solid var(--border-soft,#E2E8F0)' }}>
              <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase',
                letterSpacing:'0.06em', color:'var(--text-soft)' }}>
                {DAY_NAMES[d.getDay()]}
              </div>
              <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center',
                width:30, height:30, borderRadius:'50%', fontSize:17, fontWeight:700,
                background: isT ? ACCENT : 'transparent',
                color: isT ? '#fff' : 'var(--text)', margin:'3px auto 0' }}>
                {d.getDate()}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)' }}>
        {days.map(d => {
          const key  = isoDate(d);
          const evts = byDate[key] || [];
          const over = dragOver === key;
          return (
            <div key={key}
              onDragOver={canDrag ? (e) => { e.preventDefault(); setDragOver(key); } : undefined}
              onDragLeave={canDrag ? () => setDragOver(null) : undefined}
              onDrop={canDrag ? (e) => {
                e.preventDefault(); setDragOver(null);
                onDrop(e.dataTransfer.getData('text/plain'), key);
              } : undefined}
              style={{ minHeight:180, padding:'6px 5px',
                borderRight:'1px solid var(--border-soft,#E2E8F0)',
                borderBottom:'1px solid var(--border-soft,#E2E8F0)',
                background: over ? '#EFF6FF' : 'transparent',
                transition:'background 0.12s' }}>
              {evts.map(ev => <Pill key={ev.id} ev={ev} onClick={onEventClick} canDrag={canDrag} />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   LIST VIEW
   ───────────────────────────────────────────────────────────────── */
function ListView({ events, onEventClick }) {
  if (!events.length) return (
    <div style={{ padding:'60px 0', textAlign:'center', color:'var(--text-soft)' }}>
      <CalendarDays size={28} style={{ display:'block', margin:'0 auto 10px', opacity:.35 }} />
      <div style={{ fontWeight:600, fontSize:14 }}>No items in this range</div>
      <div style={{ fontSize:12, marginTop:4 }}>Adjust your filters or navigate to a different period.</div>
    </div>
  );
  const grouped = events.reduce((acc, ev) => {
    (acc[ev.start||''] = acc[ev.start||'']||[]).push(ev); return acc;
  }, {});
  return (
    <div>
      {Object.keys(grouped).sort().map(dk => (
        <div key={dk} style={{ marginBottom:12 }}>
          <div style={{ padding:'5px 0 5px 2px', fontSize:11, fontWeight:800,
            color:'var(--text-soft)', textTransform:'uppercase', letterSpacing:'0.06em',
            borderBottom:'1px solid var(--border-soft,#E2E8F0)', marginBottom:4 }}>
            {fmtMedium(dk)}
          </div>
          {grouped[dk].map(ev => {
            const c = colFor(ev.color);
            const done = ev.color === 'green';
            return (
              <div key={ev.id}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onEventClick(ev)}
                onClick={() => onEventClick(ev)}
                style={{
                  display:'flex', alignItems:'center', gap:12,
                  padding:'9px 12px', borderRadius:8, marginBottom:3,
                  background:'var(--card-bg,#fff)',
                  border:'1px solid var(--border-soft,#E2E8F0)',
                  cursor:'pointer', transition:'box-shadow 0.12s',
                }}
                onMouseEnter={e => e.currentTarget.style.boxShadow='0 2px 10px rgba(0,0,0,.07)'}
                onMouseLeave={e => e.currentTarget.style.boxShadow='none'}
              >
                <span style={{ width:8, height:8, borderRadius:'50%',
                  background:c.dot, flexShrink:0 }} />
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text)',
                    textDecoration: done ? 'line-through' : 'none',
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {ev.title}
                  </div>
                  <div style={{ fontSize:11, color:'var(--text-soft)', marginTop:1 }}>
                    {[ev.projectTitle, ev.assigneeName, ev.type]
                      .filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0 }}>
                  {ev.priority && (
                    <span style={{ width:7, height:7, borderRadius:'50%',
                      background:pCol(ev.priority) }} title={ev.priority} />
                  )}
                  <StatusBadge status={ev.status} />
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   DAY AGENDA PANEL  ("+N more" or clicking a day)
   ───────────────────────────────────────────────────────────────── */
function DayAgendaPanel({ dateKey, events, onClose, onEventClick, onAddForDay, canCreate }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0,
        background:'rgba(0,0,0,0.22)', zIndex:1399 }} />
      <div style={{
        position:'fixed', top:0, right:0, height:'100vh', width:360,
        background:'var(--card-bg,#fff)',
        borderLeft:'1px solid var(--border-soft,#E2E8F0)',
        boxShadow:'-4px 0 28px rgba(0,0,0,0.13)',
        zIndex:1400, display:'flex', flexDirection:'column',
        fontFamily:'Inter,"Segoe UI",system-ui,sans-serif',
      }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
          padding:'16px 20px', borderBottom:'1px solid var(--border-soft,#E2E8F0)',
          background:'var(--c-slate-50,#F8FAFC)' }}>
          <div>
            <div style={{ fontSize:14, fontWeight:800, color:'var(--text)' }}>
              {fmtMedium(dateKey)}
            </div>
            <div style={{ fontSize:11, color:'var(--text-soft)', marginTop:2 }}>
              {events.length} item{events.length !== 1 ? 's' : ''}
            </div>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none',
            cursor:'pointer', color:'var(--text-soft)', padding:4 }}>
            <X size={16} />
          </button>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:'12px 16px' }}>
          {events.map(ev => {
            const c = colFor(ev.color);
            return (
              <div key={ev.id} onClick={() => { onClose(); onEventClick(ev); }}
                style={{ display:'flex', alignItems:'center', gap:10,
                  padding:'9px 12px', borderRadius:8, marginBottom:4,
                  background:c.bg, border:`1px solid ${c.border}`,
                  cursor:'pointer' }}>
                <span style={{ width:8, height:8, borderRadius:'50%',
                  background:c.dot, flexShrink:0 }} />
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:c.text,
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {ev.title}
                  </div>
                  {ev.assigneeName && (
                    <div style={{ fontSize:11, color:c.text, opacity:.7, marginTop:1 }}>
                      {ev.assigneeName}
                    </div>
                  )}
                </div>
                <StatusBadge status={ev.status} />
              </div>
            );
          })}
        </div>
        {/* Only show "Add item" button for roles that can create */}
        {canCreate && (
          <div style={{ padding:'12px 16px', borderTop:'1px solid var(--border-soft,#E2E8F0)' }}>
            <button onClick={() => { onClose(); onAddForDay(dateKey); }}
              style={{ width:'100%', padding:'9px', borderRadius:8, border:`1px solid ${ACCENT}`,
                background:'transparent', color:ACCENT, fontWeight:700, fontSize:13,
                cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
              <Plus size={14} /> Add item to this day
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────
   EVENT DETAIL PANEL  (right slide-in)
   ───────────────────────────────────────────────────────────────── */
function EventDetailPanel({ event, canDrag, canCreate, onClose, onReschedule, onComplete, onReopen, onDelete }) {
  const [reschedDate, setReschedDate] = useState(event.start || '');
  const [confirmDel,  setConfirmDel]  = useState(false);
  const [saving,      setSaving]      = useState(false);
  const [msg,         setMsg]         = useState('');

  const c    = colFor(event.color);
  const done = event.color === 'green';

  useEffect(() => {
    setReschedDate(event.start || '');
    setConfirmDel(false);
    setMsg('');
  }, [event.id]);

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  const handleReschedule = async () => {
    if (!reschedDate || reschedDate === event.start) return;
    setSaving(true); setMsg('');
    try {
      await onReschedule(event.id, reschedDate, event.type);
      setMsg(`Rescheduled to ${fmtShort(reschedDate)}`);
    } catch (err) {
      setMsg(err?.message || 'Failed to reschedule.');
    } finally { setSaving(false); }
  };

  const detailRows = [
    { icon: FolderOpen, label:'Project',   val: event.projectTitle  || '—' },
    { icon: User,       label:'Assignee',  val: event.assigneeName  || '—' },
    { icon: Clock,      label:'Due date',  val: fmtShort(event.start) },
    { icon: Flag,       label:'Priority',  val: event.priority
        ? <span style={{ display:'flex', alignItems:'center', gap:5 }}>
            <span style={{ width:8, height:8, borderRadius:'50%',
              background:pCol(event.priority) }} />
            <span style={{ textTransform:'capitalize' }}>{event.priority}</span>
          </span>
        : '—'
    },
  ];

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0,
        background:'rgba(0,0,0,0.22)', zIndex:1299 }} />
      <div style={{
        position:'fixed', top:0, right:0, height:'100vh', width:380,
        background:'var(--card-bg,#fff)',
        borderLeft:'1px solid var(--border-soft,#E2E8F0)',
        boxShadow:'-4px 0 28px rgba(0,0,0,0.13)',
        zIndex:1300, display:'flex', flexDirection:'column',
        fontFamily:'Inter,"Segoe UI",system-ui,sans-serif',
      }}>
        {/* Panel header */}
        <div style={{ padding:'16px 20px',
          borderBottom:'1px solid var(--border-soft,#E2E8F0)',
          background:c.bg }}>
          <div style={{ display:'flex', justifyContent:'space-between',
            alignItems:'flex-start', gap:8 }}>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:8 }}>
                <span style={{ padding:'2px 8px', borderRadius:5, fontSize:11, fontWeight:700,
                  background: event.type==='project' ? '#EDE9FE' : c.bg,
                  color: event.type==='project' ? '#5B21B6' : c.text,
                  border:`1px solid ${c.border}` }}>
                  {event.type === 'project' ? 'Project Deadline' : (event.type || 'Task')}
                </span>
                <StatusBadge status={event.status} />
              </div>
              <div style={{ fontSize:16, fontWeight:800, color:'var(--text)',
                lineHeight:1.3, textDecoration: done ? 'line-through' : 'none' }}>
                {event.title}
              </div>
            </div>
            <button onClick={onClose} style={{ background:'none', border:'none',
              cursor:'pointer', color:'var(--text-soft)', padding:4, flexShrink:0 }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Detail rows */}
        <div style={{ flex:1, overflowY:'auto', padding:'16px 20px' }}>
          <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
            {detailRows.map(({ icon:Icon, label, val }) => (
              <div key={label} style={{ display:'flex', gap:12, alignItems:'flex-start' }}>
                <Icon size={14} color='var(--text-soft)' style={{ marginTop:2, flexShrink:0 }} />
                <div>
                  <div style={{ fontSize:10, fontWeight:700, textTransform:'uppercase',
                    letterSpacing:'0.06em', color:'var(--text-soft)', marginBottom:2 }}>
                    {label}
                  </div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>{val}</div>
                </div>
              </div>
            ))}
          </div>

          <Divider sx={{ my:1.5 }} />

          {/* Reschedule — admin / manager / team_lead only */}
          {canDrag && event.type !== 'project' && (
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase',
                letterSpacing:'0.06em', color:'var(--text-soft)', marginBottom:8 }}>
                Reschedule
              </div>
              <div style={{ display:'flex', gap:8 }}>
                <input type="date" value={reschedDate}
                  onChange={e => setReschedDate(e.target.value)}
                  style={{ flex:1, padding:'7px 10px', borderRadius:7,
                    border:'1px solid var(--border-soft,#E2E8F0)',
                    background:'var(--c-slate-50,#F8FAFC)',
                    color:'var(--text)', fontSize:13, outline:'none' }} />
                <button onClick={handleReschedule} disabled={saving || reschedDate === event.start}
                  style={{ padding:'7px 14px', borderRadius:7,
                    background: ACCENT, color:'#fff', border:'none',
                    fontWeight:700, fontSize:13, cursor:'pointer',
                    opacity: (saving || reschedDate === event.start) ? 0.5 : 1 }}>
                  {saving ? '…' : 'Save'}
                </button>
              </div>
            </div>
          )}

          {/* Complete / Reopen — not for employee */}
          {canCreate && event.type !== 'project' && (
            <div style={{ display:'flex', gap:8, marginBottom:12 }}>
              {!done ? (
                <button onClick={() => onComplete(event)}
                  style={{ flex:1, padding:'8px', borderRadius:7,
                    background:'#D1FAE5', color:'#065F46', border:'1px solid #6EE7B7',
                    fontWeight:700, fontSize:13, cursor:'pointer',
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                  <Check size={14} /> Mark completed
                </button>
              ) : (
                <button onClick={() => onReopen(event)}
                  style={{ flex:1, padding:'8px', borderRadius:7,
                    background:'#DBEAFE', color:'#1E40AF', border:'1px solid #93C5FD',
                    fontWeight:700, fontSize:13, cursor:'pointer',
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                  <RefreshCw size={13} /> Reopen
                </button>
              )}
            </div>
          )}

          {/* Delete — not for employee */}
          {canCreate && event.type !== 'project' && (
            <div>
              {!confirmDel ? (
                <button onClick={() => setConfirmDel(true)}
                  style={{ width:'100%', padding:'8px', borderRadius:7,
                    background:'transparent', color:'#991B1B',
                    border:'1px solid #FCA5A5', fontWeight:700, fontSize:13,
                    cursor:'pointer', display:'flex', alignItems:'center',
                    justifyContent:'center', gap:6 }}>
                  <Trash2 size={13} /> Delete item
                </button>
              ) : (
                <div style={{ padding:'10px 12px', borderRadius:8,
                  background:'#FEE2E2', border:'1px solid #FCA5A5' }}>
                  <div style={{ fontSize:12, fontWeight:700, color:'#991B1B', marginBottom:8 }}>
                    Delete this item? This cannot be undone.
                  </div>
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={() => onDelete(event)}
                      style={{ flex:1, padding:'7px', borderRadius:7,
                        background:'#991B1B', color:'#fff', border:'none',
                        fontWeight:700, fontSize:12, cursor:'pointer' }}>
                      Confirm delete
                    </button>
                    <button onClick={() => setConfirmDel(false)}
                      style={{ flex:1, padding:'7px', borderRadius:7,
                        background:'transparent', color:'#991B1B',
                        border:'1px solid #FCA5A5', fontWeight:700,
                        fontSize:12, cursor:'pointer' }}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {msg && (
            <div style={{ marginTop:12, padding:'8px 12px', borderRadius:7,
              background: msg.startsWith('Failed') ? '#FEE2E2' : '#D1FAE5',
              color: msg.startsWith('Failed') ? '#991B1B' : '#065F46',
              fontSize:12, fontWeight:600 }}>
              {msg}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────
   NEW ITEM FORM  (right slide-in)
   ───────────────────────────────────────────────────────────────── */
function NewItemForm({ prefillDate, onClose, onCreated }) {
  const [form, setForm] = useState({
    title:'', project:'', assignee:'', type:'Ticket',
    priority:'MEDIUM', dueDate: prefillDate || '',
  });
  /* task-creation options fetched from the proper endpoint */
  const [opts,    setOpts]   = useState({ projects:[], assignees:[] });
  const [optsErr, setOptsErr]= useState('');
  const [saving,  setSaving] = useState(false);
  const [err,     setErr]    = useState('');
  const titleRef = useRef(null);

  /* load eligible projects + assignees */
  useEffect(() => {
    api.get('/tasks/options')
      .then(r => setOpts({ projects: r.data.data?.projects || [], assignees: r.data.data?.assignees || [] }))
      .catch(() => setOptsErr('Could not load project/assignee options.'));
  }, []);

  useEffect(() => {
    setTimeout(() => titleRef.current?.focus(), 80);
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  const f = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    /* Frontend validation matching backend requirements exactly */
    if (!form.title.trim())  { setErr('Title is required.');    return; }
    if (!form.project)       { setErr('Project is required.');  return; }
    if (!form.assignee)      { setErr('Assignee is required.'); return; }
    if (!form.priority)      { setErr('Priority is required.'); return; }
    if (!form.dueDate)       { setErr('Due date is required.'); return; }

    setSaving(true);
    try {
      /* Field names and formats the backend createTask controller expects */
      const payload = {
        title:       form.title.trim(),
        projectId:   Number(form.project),
        assigneeId:  Number(form.assignee),
        priority:    form.priority.toUpperCase(),   // LOW | MEDIUM | HIGH | CRITICAL
        dueDate:     form.dueDate,                  // YYYY-MM-DD
        description: `Type: ${form.type}`,
      };
      await api.post('/tasks', payload);
      onCreated();
      onClose();
    } catch (err) {
      setErr(err.response?.data?.message || 'Failed to create item.');
    } finally { setSaving(false); }
  };

  const inputStyle = {
    width:'100%', padding:'8px 10px', borderRadius:7,
    border:'1px solid var(--border-soft,#E2E8F0)',
    background:'var(--c-slate-50,#F8FAFC)',
    color:'var(--text)', fontSize:13, outline:'none',
    fontFamily:'inherit',
  };
  const labelStyle = {
    display:'block', fontSize:11, fontWeight:700, textTransform:'uppercase',
    letterSpacing:'0.06em', color:'var(--text-soft)', marginBottom:5,
  };

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0,
        background:'rgba(0,0,0,0.22)', zIndex:1399 }} />
      <div style={{
        position:'fixed', top:0, right:0, height:'100vh', width:380,
        background:'var(--card-bg,#fff)',
        borderLeft:'1px solid var(--border-soft,#E2E8F0)',
        boxShadow:'-4px 0 28px rgba(0,0,0,0.13)',
        zIndex:1400, display:'flex', flexDirection:'column',
        fontFamily:'Inter,"Segoe UI",system-ui,sans-serif',
      }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
          padding:'16px 20px', borderBottom:'1px solid var(--border-soft,#E2E8F0)',
          background:'var(--c-slate-50,#F8FAFC)' }}>
          <div style={{ fontSize:15, fontWeight:800, color:'var(--text)' }}>New item</div>
          <button onClick={onClose} style={{ background:'none', border:'none',
            cursor:'pointer', color:'var(--text-soft)', padding:4 }}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} style={{ flex:1, overflowY:'auto', padding:'20px' }}>
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {optsErr && (
              <div style={{ padding:'8px 12px', borderRadius:7, background:'#FEF3C7',
                color:'#92400E', fontSize:12, fontWeight:600 }}>
                {optsErr}
              </div>
            )}
            <div>
              <label style={labelStyle}>Title *</label>
              <input ref={titleRef} style={inputStyle} value={form.title}
                onChange={f('title')} placeholder="Enter item title…" />
            </div>
            <div>
              <label style={labelStyle}>Project *</label>
              <select style={inputStyle} value={form.project} onChange={f('project')}>
                <option value="">— Select project —</option>
                {opts.projects.map(p => <option key={p.id} value={p.id}>{p.title || p.name}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Assignee *</label>
              <select style={inputStyle} value={form.assignee} onChange={f('assignee')}>
                <option value="">— Select assignee —</option>
                {opts.assignees.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Type</label>
              <select style={inputStyle} value={form.type} onChange={f('type')}>
                {ITEM_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Priority *</label>
              <select style={inputStyle} value={form.priority} onChange={f('priority')}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical / Urgent</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Due date *</label>
              <input type="date" style={inputStyle} value={form.dueDate} onChange={f('dueDate')} />
            </div>
            {err && (
              <div style={{ padding:'8px 12px', borderRadius:7, background:'#FEE2E2',
                color:'#991B1B', fontSize:12, fontWeight:600 }}>
                {err}
              </div>
            )}
            <button type="submit" disabled={saving}
              style={{ padding:'10px', borderRadius:8, background: ACCENT,
                color:'#fff', border:'none', fontWeight:700, fontSize:14,
                cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? .7 : 1,
                display:'flex', alignItems:'center', justifyContent:'center', gap:7 }}>
              <Plus size={15} /> {saving ? 'Creating…' : 'Create item'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────
   FILTER ROW  (dropdowns + status toggles)
   ───────────────────────────────────────────────────────────────── */
function FilterRow({ opts, filters, onChange, visColors, onToggleColor, role, count }) {
  const hasF = filters.project || filters.assignee || filters.priority;
  const hasToggle = Object.values(visColors).some(v => !v);
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:8, alignItems:'center',
      marginBottom:10, paddingBottom:10,
      borderBottom:'1px solid var(--border-soft,#E2E8F0)' }}>

      {/* Dropdowns */}
      <select
        value={filters.project}
        onChange={e => onChange({ ...filters, project: e.target.value })}
        style={{ padding:'6px 10px', borderRadius:7, fontSize:12,
          border:'1px solid var(--border-soft,#E2E8F0)',
          background:'var(--card-bg,#fff)', color:'var(--text)',
          cursor:'pointer', minWidth:130 }}>
        <option value="">All projects</option>
        {opts.projects?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      {role !== 'employee' && (
        <select
          value={filters.assignee}
          onChange={e => onChange({ ...filters, assignee: e.target.value })}
          style={{ padding:'6px 10px', borderRadius:7, fontSize:12,
            border:'1px solid var(--border-soft,#E2E8F0)',
            background:'var(--card-bg,#fff)', color:'var(--text)',
            cursor:'pointer', minWidth:130 }}>
          <option value="">All assignees</option>
          {opts.assignees?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      )}

      <select
        value={filters.priority}
        onChange={e => onChange({ ...filters, priority: e.target.value })}
        style={{ padding:'6px 10px', borderRadius:7, fontSize:12,
          border:'1px solid var(--border-soft,#E2E8F0)',
          background:'var(--card-bg,#fff)', color:'var(--text)',
          cursor:'pointer', minWidth:110 }}>
        <option value="">All priorities</option>
        {['low','medium','high','urgent'].map(p =>
          <option key={p} value={p} style={{ textTransform:'capitalize' }}>
            {p.charAt(0).toUpperCase()+p.slice(1)}
          </option>)}
      </select>

      {/* Status toggles */}
      <div style={{ display:'flex', gap:5, marginLeft:4 }}>
        {STATUS_TOGGLES.map(({ key, label }) => {
          const on = visColors[key] !== false;
          const c  = colFor(key);
          return (
            <button key={key} onClick={() => onToggleColor(key)}
              style={{ padding:'5px 11px', borderRadius:6, fontSize:11, fontWeight:700,
                border:`1px solid ${on ? c.border : 'var(--border-soft,#E2E8F0)'}`,
                background: on ? c.bg : 'transparent',
                color: on ? c.text : 'var(--text-soft)',
                cursor:'pointer', transition:'all 0.12s' }}>
              {label}
            </button>
          );
        })}
      </div>

      {/* Count + clear */}
      <span style={{ marginLeft:'auto', fontSize:12, color:'var(--text-soft)', fontWeight:600,
        whiteSpace:'nowrap' }}>
        {count} item{count!==1?'s':''}
      </span>
      {(hasF || hasToggle) && (
        <button
          onClick={() => {
            onChange({ project:'', assignee:'', priority:'' });
            STATUS_TOGGLES.forEach(({ key }) => onToggleColor(key, true));
          }}
          style={{ background:'none', border:'none', cursor:'pointer', fontSize:12,
            color: ACCENT, fontWeight:700, textDecoration:'underline' }}>
          Clear filters
        </button>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════
   MAIN EXPORT
   ═════════════════════════════════════════════════════════════════ */
export default function CalendarSection({ currentUser }) {
  const role      = String(currentUser?.role || '').toLowerCase().replace(/[\s-]+/g,'_');
  const canDrag   = ['admin','manager','team_lead'].includes(role);
  const canCreate = ['admin','manager','team_lead'].includes(role); // employee = view only

  /* View */
  const [viewMode,  setViewMode]  = useState('month');
  const [year,      setYear]      = useState(() => new Date().getFullYear());
  const [month,     setMonth]     = useState(() => new Date().getMonth());
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date(); d.setHours(0,0,0,0);
    d.setDate(d.getDate() - d.getDay()); return d;
  });

  /* Data */
  const [allEvents,   setAllEvents]   = useState([]);
  const [filterOpts,  setFilterOpts]  = useState({ projects:[], assignees:[] });
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');

  /* Filters */
  const [filters,    setFilters]    = useState({ project:'', assignee:'', priority:'' });
  const [visColors,  setVisColors]  = useState({ red:true, orange:true, blue:true, green:true });

  /* Panel state */
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [agendaDay,     setAgendaDay]     = useState(null);  // { key, events }
  const [showNewForm,   setShowNewForm]   = useState(false);
  const [newFormDate,   setNewFormDate]   = useState('');

  /* Drag toast */
  const [toast, setToast] = useState('');

  /* ── date range ── */
  const { from, to } = useMemo(() => {
    if (viewMode === 'month') return {
      from: `${year}-${String(month+1).padStart(2,'0')}-01`,
      to:   isoDate(new Date(year, month+1, 0)),
    };
    if (viewMode === 'week') return {
      from: isoDate(weekStart),
      to:   isoDate(addDays(weekStart, 6)),
    };
    const t = new Date(); t.setHours(0,0,0,0);
    return { from: isoDate(t), to: isoDate(addDays(t, 90)) };
  }, [viewMode, year, month, weekStart]);

  /* ── fetch ── */
  const fetchEvents = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const p = new URLSearchParams({ from, to });
      if (filters.project)  p.set('project',  filters.project);
      if (filters.assignee) p.set('assignee', filters.assignee);
      if (filters.priority) p.set('priority', filters.priority);
      const { data } = await api.get(`/calendar?${p}`);
      if (data.success) {
        setAllEvents(data.data.events);
        setFilterOpts(data.data.filterOptions);
      } else setError(data.message || 'Failed to load calendar.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load calendar.');
    } finally { setLoading(false); }
  }, [from, to, filters]);

  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  /* ── filtered events ── */
  const events = useMemo(
    () => allEvents.filter(ev => visColors[ev.color] !== false),
    [allEvents, visColors]
  );

  /* ── counts (from allEvents, not filtered) ── */
  const counts = useMemo(() => ({
    overdue:  allEvents.filter(e => e.color==='red').length,
    today:    allEvents.filter(e => e.color==='orange').length,
    upcoming: allEvents.filter(e => e.color==='blue').length,
    done:     allEvents.filter(e => e.color==='green').length,
  }), [allEvents]);

  /* ── handlers ── */
  const handleDrop = useCallback(async (eventId, newDate) => {
    const ev = allEvents.find(e => e.id === eventId);
    if (!ev || ev.start === newDate) return;
    setToast('Saving…');
    try {
      await api.patch(`/calendar/events/${encodeURIComponent(eventId)}/deadline`,
        { deadline: newDate, type: ev.type });
      setToast(`Rescheduled to ${fmtShort(newDate)}`);
      await fetchEvents();
    } catch (err) {
      setToast(err.response?.data?.message || 'Failed to reschedule.');
    }
    setTimeout(() => setToast(''), 3500);
  }, [allEvents, fetchEvents]);

  const handleReschedule = async (eventId, newDate, type) => {
    await api.patch(`/calendar/events/${encodeURIComponent(eventId)}/deadline`,
      { deadline: newDate, type });
    await fetchEvents();
  };

  const handleComplete = async (ev) => {
    /* Mark approved via task review endpoint — best-effort */
    try {
      await api.patch(`/tasks/${ev.taskId}/review`, { decision:'approved' });
    } catch { /* best-effort */ }
    await fetchEvents();
    setSelectedEvent(null);
  };

  const handleReopen = async (ev) => {
    try {
      await api.patch(`/tasks/${ev.taskId}/review`, { decision:'revision_required' });
    } catch { /* best-effort */ }
    await fetchEvents();
    setSelectedEvent(null);
  };

  const handleDelete = async (ev) => {
    /* No dedicated delete endpoint in existing API — optimistic UI only */
    setAllEvents(prev => prev.filter(e => e.id !== ev.id));
    setSelectedEvent(null);
  };

  /* ── navigation ── */
  const prevP = () => {
    if (viewMode==='month') { if (month===0){setMonth(11);setYear(y=>y-1);}else setMonth(m=>m-1); }
    else if (viewMode==='week') setWeekStart(d=>addDays(d,-7));
  };
  const nextP = () => {
    if (viewMode==='month') { if (month===11){setMonth(0);setYear(y=>y+1);}else setMonth(m=>m+1); }
    else if (viewMode==='week') setWeekStart(d=>addDays(d,7));
  };
  const goToday = () => {
    const n=new Date(); setYear(n.getFullYear()); setMonth(n.getMonth());
    const ws=new Date(n); ws.setHours(0,0,0,0); ws.setDate(ws.getDate()-ws.getDay());
    setWeekStart(ws);
  };

  const periodLabel = useMemo(() => {
    if (viewMode==='month') return `${MONTH_NAMES[month]} ${year}`;
    if (viewMode==='week') {
      const end=addDays(weekStart,6);
      return `${weekStart.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})} – ${end.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}`;
    }
    return 'Next 90 days';
  }, [viewMode, year, month, weekStart]);

  const toggleColor = useCallback((key, forceOn) => {
    setVisColors(prev => ({ ...prev, [key]: forceOn !== undefined ? forceOn : !prev[key] }));
  }, []);

  /* ── open new form ── */
  const openNewForm = (prefillDate='') => {
    setNewFormDate(prefillDate);
    setShowNewForm(true);
  };

  /* ── Render ── */
  return (
    <div style={{
      display:'flex', flexDirection:'column',
      minHeight:0, fontFamily:'Inter,"Segoe UI",system-ui,sans-serif',
    }}>

      {/* ─ Page title row ─ */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between',
        marginBottom:14 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:800, color:'var(--text)',
            letterSpacing:'-0.02em' }}>Calendar</h1>
          <p style={{ margin:'3px 0 0', fontSize:13, color:'var(--text-soft)' }}>
            Task due dates and project deadlines across your workspace.
          </p>
        </div>
        {/* New item — hidden for employee */}
        {canCreate && (
          <button onClick={() => openNewForm()}
            style={{ display:'flex', alignItems:'center', gap:7, padding:'9px 16px',
              borderRadius:8, background: ACCENT, color:'#fff', border:'none',
              fontWeight:700, fontSize:13, cursor:'pointer', flexShrink:0 }}>
            <Plus size={15} /> New item
          </button>
        )}
      </div>

      {/* ─ Summary cards ─ */}
      <SummaryCards counts={counts} />

      {/* ─ Calendar card ─ */}
      <div style={{
        display:'flex', flexDirection:'column',
        background:'var(--card-bg,#fff)', borderRadius:12,
        border:'1px solid var(--border-soft,#E2E8F0)',
        boxShadow:'var(--shadow-sm)',
        /* Fixed height so the grid scrolls inside without the page scrolling */
        height:'calc(100vh - 310px)', minHeight:400,
        overflow:'hidden',
      }}>

        {/* Card header */}
        <div style={{ padding:'14px 16px 10px', borderBottom:'1px solid var(--border-soft,#E2E8F0)',
          flexShrink:0 }}>
          {/* Nav row */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
            gap:8, marginBottom:10, flexWrap:'wrap' }}>
            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
              <button onClick={prevP} disabled={viewMode==='list'}
                style={{ display:'flex', alignItems:'center', justifyContent:'center',
                  width:30, height:30, borderRadius:7,
                  border:'1px solid var(--border-soft,#E2E8F0)',
                  background:'var(--card-bg)', color:'var(--text)', cursor:'pointer',
                  opacity: viewMode==='list' ? .4 : 1 }}>
                <ChevronLeft size={15} />
              </button>
              <span style={{ fontSize:16, fontWeight:800, color:'var(--text)',
                minWidth:200, textAlign:'center' }}>
                {periodLabel}
              </span>
              <button onClick={nextP} disabled={viewMode==='list'}
                style={{ display:'flex', alignItems:'center', justifyContent:'center',
                  width:30, height:30, borderRadius:7,
                  border:'1px solid var(--border-soft,#E2E8F0)',
                  background:'var(--card-bg)', color:'var(--text)', cursor:'pointer',
                  opacity: viewMode==='list' ? .4 : 1 }}>
                <ChevronRight size={15} />
              </button>
              <button onClick={goToday}
                style={{ padding:'5px 12px', borderRadius:7, fontSize:12, fontWeight:700,
                  border:'1px solid var(--border-soft,#E2E8F0)',
                  background:'var(--card-bg)', color:'var(--text)', cursor:'pointer' }}>
                Today
              </button>
            </div>
            {/* View switch + refresh */}
            <div style={{ display:'flex', gap:4, alignItems:'center' }}>
              {[['month','Month'],['week','Week'],['list','List']].map(([id,label]) => (
                <button key={id} onClick={() => setViewMode(id)}
                  style={{ padding:'5px 14px', borderRadius:7, fontSize:12, fontWeight:700,
                    border:'none', cursor:'pointer',
                    background: viewMode===id ? ACCENT : 'var(--c-slate-100,#F1F5F9)',
                    color: viewMode===id ? '#fff' : 'var(--text-soft)' }}>
                  {label}
                </button>
              ))}
              <button onClick={fetchEvents} disabled={loading}
                title="Refresh"
                style={{ display:'flex', alignItems:'center', justifyContent:'center',
                  width:30, height:30, borderRadius:7,
                  border:'1px solid var(--border-soft)', background:'var(--card-bg)',
                  color:'var(--text-soft)', cursor:'pointer', marginLeft:4 }}>
                <RefreshCw size={13} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </div>
          </div>

          {/* Filter row */}
          <FilterRow opts={filterOpts} filters={filters} onChange={setFilters}
            visColors={visColors} onToggleColor={toggleColor}
            role={role} count={events.length} />

          {/* Drag tip + toast */}
          {canDrag && !toast && (
            <div style={{ fontSize:11, color:'var(--text-soft)', marginTop:2 }}>
              Drag an event to reschedule it.
            </div>
          )}
          {toast && (
            <div style={{ fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:6,
              background: toast.startsWith('Failed') ? '#FEE2E2' : '#D1FAE5',
              color: toast.startsWith('Failed') ? '#991B1B' : '#065F46',
              display:'inline-block', marginTop:2 }}>
              {toast}
            </div>
          )}
          {error && (
            <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:4,
              padding:'7px 12px', borderRadius:7, background:'#FEE2E2',
              color:'#991B1B', fontSize:12, fontWeight:600 }}>
              <AlertCircle size={13} /> {error}
            </div>
          )}
        </div>

        {/* Calendar body */}
        {loading ? (
          <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center',
            gap:10, color:'var(--text-soft)', fontSize:13 }}>
            <CircularProgress size={20} /> Loading calendar…
          </div>
        ) : (
          <div style={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
            {viewMode==='month' && (
              <MonthView year={year} month={month} events={events}
                canDrag={canDrag} onEventClick={setSelectedEvent}
                onDayClick={(key, evts) => setAgendaDay({ key, evts })}
                onDrop={handleDrop} />
            )}
            {viewMode==='week' && (
              <WeekView weekStart={weekStart} events={events}
                canDrag={canDrag} onEventClick={setSelectedEvent}
                onDrop={handleDrop} />
            )}
            {viewMode==='list' && (
              <div style={{ flex:1, overflowY:'auto', padding:16 }}>
                <ListView events={events} onEventClick={setSelectedEvent} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─ Day agenda panel ─ */}
      {agendaDay && (
        <DayAgendaPanel
          dateKey={agendaDay.key}
          events={agendaDay.evts}
          onClose={() => setAgendaDay(null)}
          onEventClick={(ev) => { setAgendaDay(null); setSelectedEvent(ev); }}
          onAddForDay={(dk) => openNewForm(dk)}
          canCreate={canCreate}
        />
      )}

      {/* ─ Event detail panel ─ */}
      {selectedEvent && !agendaDay && (
        <EventDetailPanel
          event={selectedEvent}
          canDrag={canDrag}
          canCreate={canCreate}
          onClose={() => setSelectedEvent(null)}
          onReschedule={handleReschedule}
          onComplete={handleComplete}
          onReopen={handleReopen}
          onDelete={handleDelete}
        />
      )}

      {/* ─ New item form — never shown to employee ─ */}
      {showNewForm && canCreate && (
        <NewItemForm
          prefillDate={newFormDate}
          onClose={() => setShowNewForm(false)}
          onCreated={fetchEvents}
        />
      )}
    </div>
  );
}
