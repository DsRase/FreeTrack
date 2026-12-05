import React, { useState } from 'react';
import './CalendarViews.css';
import { calendarSegments } from './calendarSegments.js';
import Dialog from './Dialog.jsx';

const DAY = 86400000;
const MIN = 60000;
const pad = n => String(n).padStart(2, '0');
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const monday = date => addDays(date, -(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7);
const parts = (date, zone) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
}).formatToParts(date).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]));
const wallStamp = p => Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0);
function zonedDate(date, minutes, zone) {
  const target = Date.parse(`${date}T00:00:00Z`) + minutes * MIN;
  let value = target;
  for (let i = 0; i < 4; i++) {
    const offset = wallStamp(parts(new Date(value), zone)) - value;
    const next = target - offset;
    if (next === value) break;
    value = next;
  }
  return new Date(value);
}
export function rangeFor(date, mode, timezone = 'UTC') {
  const start = mode === 'week' ? monday(date) : mode === 'month' ? `${date.slice(0, 7)}-01` : date;
  const end = mode === 'month' ? new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 1)).toISOString().slice(0, 10) : addDays(start, mode === 'week' ? 7 : 1);
  return { from_at: zonedDate(start, 0, timezone).toISOString(), to_at: zonedDate(end, 0, timezone).toISOString() };
}
const timeLabel = (value, locale, timezone) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(value));
const keyFor = task => task.series_id ? `${task.series_id}:${task.occurrence_date}` : task.id;
const draft = (task, start, end) => ({ kind: 'task', ...task, start_at: new Date(start).toISOString(), end_at: new Date(end).toISOString() });

export function Calendar({ date, mode = 'week', tasks = [], locale = 'en', timezone = 'UTC', t, open, saveSchedule }) {
  const [gesture, setGesture] = useState(null);
  const [group, setGroup] = useState(null);
  const [groupLimit, setGroupLimit] = useState(50);
  const startDay = mode === 'week' ? monday(date) : date;
  const days = Array.from({ length: mode === 'week' ? 7 : 1 }, (_, i) => addDays(startDay, i));
  const minuteAt = (event, column) => Math.max(0, Math.min(1430, Math.floor((event.clientY - column.getBoundingClientRect().top) / column.getBoundingClientRect().height * 144) * 10));
  function begin(event, day, task, action = 'create') {
    if (event.button !== 0) return;
    const column = event.currentTarget.closest('.ft-calendar-column');
    const minute = minuteAt(event, column);
    event.currentTarget.setPointerCapture(event.pointerId);
    setGesture({ day, currentDay: day, task, action, minute, current: minute, column, x: event.clientX, y: event.clientY, moved: false });
    event.stopPropagation();
  }
  function move(event) {
    if (!gesture) return;
    const columns = [...gesture.column.parentElement.querySelectorAll('.ft-calendar-column')];
    const target = columns.find(column => { const rect = column.getBoundingClientRect(); return event.clientX >= rect.left && event.clientX < rect.right; });
    const currentDay = target ? days[columns.indexOf(target)] : gesture.currentDay;
    setGesture({ ...gesture, currentDay, current: minuteAt(event, gesture.column), moved: gesture.moved || Math.abs(event.clientY - gesture.y) > 4 || Math.abs(event.clientX - gesture.x) > 4 });
  }
  function interval(g) {
    if (g.action === 'create') {
      const first = Math.min(g.minute, g.current), last = Math.max(g.minute, g.current);
      const start = zonedDate(g.day, first, timezone).getTime();
      return [start, g.moved ? zonedDate(g.day, Math.min(1440, Math.max(first + 10, last)), timezone).getTime() : start + 30 * MIN];
    }
    const start = Date.parse(g.task.start_at), end = Date.parse(g.task.end_at), delta = (g.current - g.minute) * MIN;
    if (g.action === 'move') {
      const shift = (Date.parse(`${g.currentDay}T00:00:00Z`) - Date.parse(`${g.day}T00:00:00Z`)) / DAY;
      const local = parts(new Date(start), timezone);
      const startDay = `${local.year}-${pad(local.month)}-${pad(local.day)}`;
      const next = zonedDate(addDays(startDay, shift), local.hour * 60 + local.minute + (g.current - g.minute), timezone).getTime();
      return [next, next + end - start];
    }
    if (g.action === 'start') return [Math.min(start + delta, end - 10 * MIN), end];
    return [start, Math.max(end + delta, start + 10 * MIN)];
  }
  function finish(event) {
    if (!gesture) return;
    const g = gesture;
    setGesture(null);
    if (g.task && !g.moved) open({ kind: 'task', ...g.task });
    else {
      const [start, end] = interval(g);
      if (end - start >= 10 * MIN) {
        if (g.task) saveSchedule?.(g.task, new Date(start).toISOString(), new Date(end).toISOString());
        else open(draft(null, start, end));
      }
    }
    event.stopPropagation();
  }
  const preview = gesture && interval(gesture);
  return <div className="ft-calendar-scroll"><div className="ft-calendar" style={{ '--ft-days': days.length }}>
    <div className="ft-calendar-corner" />{days.map(day => <div className="ft-calendar-heading" key={day}>{new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))}</div>)}
    <div className="ft-calendar-hours">{Array.from({ length: 24 }, (_, h) => <div key={h}>{pad(h)}:00</div>)}</div>
    {days.map(day => {
      const dayStart = zonedDate(day, 0, timezone).getTime(), dayEnd = zonedDate(addDays(day, 1), 0, timezone).getTime();
      const events = tasks.filter(task => task.start_at && task.end_at && Date.parse(task.start_at) < dayEnd && Date.parse(task.end_at) > dayStart);
      function position(start, end) {
        const localMinute = value => { const p = parts(new Date(value), timezone); return p.hour * 60 + p.minute; };
        const top = start <= dayStart ? 0 : localMinute(start);
        const bottom = end >= dayEnd ? 1440 : localMinute(end);
        return { top: `${top / 1440 * 100}%`, height: `${Math.max(10, bottom - top) / 1440 * 100}%` };
      }
      const segments = calendarSegments(events, dayStart, dayEnd);
      return <div className="ft-calendar-column" key={day} onPointerDown={e => begin(e, day)} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => setGesture(null)}>
        {Array.from({ length: 24 }, (_, hour) => <button key={hour} className="ft-calendar-slot" style={{ top: `${hour / 24 * 100}%` }} aria-label={`${t('newTask')} ${day} ${pad(hour)}:00`} onClick={e => { if (e.detail === 0) { const start = zonedDate(day, hour * 60, timezone); open(draft(null, start, start.getTime() + 30 * MIN)); } }} />)}
        {segments.map((segment, index) => segment.tasks.length >= 3 ? <button key={'group' + index} className="ft-calendar-event ft-calendar-group" style={position(segment.start, segment.end)} onPointerDown={e => e.stopPropagation()} onClick={() => { setGroupLimit(50); setGroup(segment.tasks); }}>{segment.tasks.length}</button> : segment.tasks.map((task, lane) => <div className="ft-calendar-event" key={index + ':' + keyFor(task)} style={{ ...position(segment.start, segment.end), left: `${lane * 100 / segment.tasks.length}%`, right: 'auto', width: `${100 / segment.tasks.length}%` }}>
          <button className="ft-calendar-resize" aria-label={`${t('start')}: ${task.title}`} onPointerDown={e => begin(e, day, task, 'start')} onClick={e => { if (e.detail === 0) open({ kind:'task', ...task }); }} />
          <button className="ft-calendar-event-body" onPointerDown={e => begin(e, day, task, 'move')} onClick={e => { if (e.detail === 0) open({ kind: 'task', ...task }); }}><strong>{task.title}</strong><span>{timeLabel(task.start_at, locale, timezone)}–{timeLabel(task.end_at, locale, timezone)}</span></button>
          <button className="ft-calendar-resize" aria-label={`${t('end')}: ${task.title}`} onPointerDown={e => begin(e, day, task, 'end')} onClick={e => { if (e.detail === 0) open({ kind:'task', ...task }); }} />
        </div>))}
        {preview && preview[0] < dayEnd && preview[1] > dayStart && <div className="ft-calendar-preview" style={position(...preview)}>{timeLabel(preview[0], locale, timezone)}–{timeLabel(preview[1], locale, timezone)}</div>}
      </div>;
    })}
  </div>{group && <Dialog label={locale.startsWith('ru') ? 'Задачи' : 'Tasks'} language={locale.startsWith('ru') ? 'ru' : 'en'} wide onClose={() => setGroup(null)}><button data-dialog-close aria-label={t('closeDialog')}>×</button>{group.slice(0, groupLimit).map(task => <p key={keyFor(task)}><button onClick={() => { setGroup(null); open({ kind: 'task', ...task }); }}>{task.title}</button></p>)}{groupLimit < group.length && <button type="button" onClick={() => setGroupLimit(groupLimit + 50)}>{locale.startsWith("ru") ? "Ещё" : "More"}</button>}</Dialog>}</div>;
}

export function Gantt({ date, tasks = [], projects = [], locale = 'en', timezone = 'UTC', t, open, scale = 'week' }) {
  const { from_at, to_at } = rangeFor(date, scale, timezone);
  const startDay = scale === 'week' ? monday(date) : `${date.slice(0, 7)}-01`;
  const days = [];
  for (let day = startDay; zonedDate(day, 0, timezone).toISOString() < to_at; day = addDays(day, 1)) days.push(day);
  const start = Date.parse(from_at), end = Date.parse(to_at);
  const [rows, setRows] = useState([]);
  const [selection, setSelection] = useState(null);
  const scheduled = tasks.filter(task => task.start_at && task.end_at && Date.parse(task.start_at) < end && Date.parse(task.end_at) > start);
  const groups = new Map();
  scheduled.forEach(task => { const key = task.project_id || ''; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(task); });
  const coordinate = value => {
    const p = parts(new Date(value), timezone), day = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
    return (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${startDay}T00:00:00Z`)) / DAY + (p.hour * 60 + p.minute) / 1440;
  };
  const bar = (a, b) => ({ left: `${Math.max(0, coordinate(a)) / days.length * 100}%`, width: `${Math.max(0.5, (Math.min(days.length, coordinate(b)) - Math.max(0, coordinate(a))) / days.length * 100)}%` });
  const track = { '--ft-gantt-days': days.length };
  function dayIndex(event, element) { const rect = element.getBoundingClientRect(); return Math.max(0, Math.min(days.length - 1, Math.floor((event.clientX - rect.left) / rect.width * days.length))); }
  return <div className="ft-gantt-scroll"><div className="ft-gantt"><div className="ft-gantt-row ft-gantt-heading"><strong>{t('title')}</strong><div className="ft-gantt-days" style={track}>{days.map(day => <span key={day}>{new Intl.DateTimeFormat(locale, {day:'numeric', month:'short', timeZone:'UTC'}).format(new Date(`${day}T12:00:00Z`))}</span>)}</div></div>
    {[...groups].map(([id, items]) => <React.Fragment key={id}><div className="ft-gantt-row ft-gantt-group"><strong>{projects.find(project => project.id === id)?.title || t('noProject')}</strong><div className="ft-gantt-track" style={track}><div className="ft-gantt-summary" style={bar(Math.min(...items.map(x => Date.parse(x.start_at))), Math.max(...items.map(x => Date.parse(x.end_at))))} /></div></div>
      {items.map(task => <div className="ft-gantt-row" key={keyFor(task)}><button className="ft-gantt-name" onClick={() => open({ kind: 'task', ...task })}>{task.title} <small>{t(task.status)}</small></button><div className="ft-gantt-track" style={track}><button className="ft-gantt-bar" style={bar(Date.parse(task.start_at), Date.parse(task.end_at))} onClick={() => open({ kind: 'task', ...task })} aria-label={task.title} /></div></div>)}
    </React.Fragment>)}
    {rows.map(id => <div className="ft-gantt-row" key={id}><button aria-label={locale.startsWith('ru') ? 'Удалить строку' : 'Remove row'} onClick={() => setRows(rows.filter(row => row !== id))}>×</button><div className="ft-gantt-track ft-gantt-select" style={track} onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); const index = dayIndex(e, e.currentTarget); setSelection({ id, first:index, last:index }); }} onPointerMove={e => { if (selection?.id === id) setSelection({...selection, last:dayIndex(e,e.currentTarget)}); }} onPointerUp={() => { if (!selection || selection.id !== id) return; const first = Math.min(selection.first, selection.last), last = Math.max(selection.first, selection.last); setSelection(null); setRows(rows.filter(row => row !== id)); open(draft(null, zonedDate(days[first], 0, timezone), zonedDate(addDays(days[last], 1), 0, timezone))); }} onPointerCancel={() => setSelection(null)}>{days.map((day, index) => <button key={day} type="button" className="ft-gantt-day-button" style={{left:`${index / days.length * 100}%`, width:`${100 / days.length}%`}} aria-label={`${t('newTask')} ${day}`} onClick={e => { if (e.detail === 0) { setRows(rows.filter(row => row !== id)); open(draft(null, zonedDate(day, 0, timezone), zonedDate(addDays(day, 1), 0, timezone))); } }} />)}{selection?.id === id && <div className="ft-gantt-preview" style={{left:`${Math.min(selection.first, selection.last) / days.length * 100}%`, width:`${(Math.abs(selection.last-selection.first)+1) / days.length * 100}%`}} />}</div></div>)}
    <button className="ft-gantt-add" aria-label={t('newTask')} onClick={() => setRows([...rows, crypto.randomUUID()])}>＋</button>
  </div></div>;
}
