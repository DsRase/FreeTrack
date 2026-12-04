import React, { useState } from 'react';
import './CalendarViews.css';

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

export function Calendar({ date, mode = 'week', tasks = [], locale = 'en', timezone = 'UTC', t, open }) {
  const [gesture, setGesture] = useState(null);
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
      return [zonedDate(g.day, first, timezone).getTime(), zonedDate(g.day, Math.min(1440, Math.max(first + 10, last)), timezone).getTime()];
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
      if (end - start >= 10 * MIN) open(draft(g.task, start, end));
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
      return <div className="ft-calendar-column" key={day} onPointerDown={e => begin(e, day)} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => setGesture(null)}>
        {Array.from({ length: 24 }, (_, hour) => <button key={hour} className="ft-calendar-slot" style={{ top: `${hour / 24 * 100}%` }} aria-label={`${t('newTask')} ${day} ${pad(hour)}:00`} onClick={e => { if (e.detail === 0) { const start = zonedDate(day, hour * 60, timezone); open(draft(null, start, start.getTime() + 10 * MIN)); } }} />)}
        {events.map(task => <div className="ft-calendar-event" key={keyFor(task)} style={position(Date.parse(task.start_at), Date.parse(task.end_at))}>
          <button className="ft-calendar-resize" aria-label={`${t('start')}: ${task.title}`} onPointerDown={e => begin(e, day, task, 'start')} />
          <button className="ft-calendar-event-body" onPointerDown={e => begin(e, day, task, 'move')} onClick={e => { if (e.detail === 0) open({ kind: 'task', ...task }); }}><strong>{task.title}</strong><span>{timeLabel(task.start_at, locale, timezone)}–{timeLabel(task.end_at, locale, timezone)}</span></button>
          <button className="ft-calendar-resize" aria-label={`${t('end')}: ${task.title}`} onPointerDown={e => begin(e, day, task, 'end')} />
        </div>)}
        {preview && preview[0] < dayEnd && preview[1] > dayStart && <div className="ft-calendar-preview" style={position(...preview)}>{timeLabel(preview[0], locale, timezone)}–{timeLabel(preview[1], locale, timezone)}</div>}
      </div>;
    })}
  </div></div>;
}

export function Gantt({ date, tasks = [], projects = [], locale = 'en', timezone = 'UTC', t, open, scale = 'week', onUnscheduled }) {
  const { from_at, to_at } = rangeFor(date, scale, timezone);
  const start = Date.parse(from_at), end = Date.parse(to_at);
  const scheduled = tasks.filter(task => task.start_at && task.end_at && Date.parse(task.start_at) < end && Date.parse(task.end_at) > start);
  const groups = new Map();
  scheduled.forEach(task => { const key = task.project_id || ''; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(task); });
  const bar = (a, b) => ({ left: `${Math.max(0, (a - start) / (end - start) * 100)}%`, width: `${Math.max(0.5, (Math.min(end, b) - Math.max(start, a)) / (end - start) * 100)}%` });
  const format = value => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: timezone }).format(new Date(value));
  return <div className="ft-gantt-scroll"><div className="ft-gantt"><div className="ft-gantt-row ft-gantt-heading"><strong>{t('title')}</strong><span>{format(start)} — {format(end - 1)}</span></div>
    {[...groups].map(([id, items]) => <React.Fragment key={id}><div className="ft-gantt-row ft-gantt-group"><strong>{projects.find(project => project.id === id)?.title || t('noProject')}</strong><div className="ft-gantt-track"><div className="ft-gantt-summary" style={bar(Math.min(...items.map(x => Date.parse(x.start_at))), Math.max(...items.map(x => Date.parse(x.end_at))))} /></div></div>
      {items.map(task => <div className="ft-gantt-row" key={keyFor(task)}><button className="ft-gantt-name" onClick={() => open({ kind: 'task', ...task })}>{task.title} <small>{t(task.status)}</small></button><div className="ft-gantt-track"><button className="ft-gantt-bar" style={bar(Date.parse(task.start_at), Date.parse(task.end_at))} aria-label={`${task.title}: ${timeLabel(task.start_at, locale, timezone)} – ${timeLabel(task.end_at, locale, timezone)}`} onClick={() => open({ kind: 'task', ...task })} /></div></div>)}
    </React.Fragment>)}
    {!scheduled.length && <div className="ft-gantt-empty">{t('empty')}</div>}
    {onUnscheduled && <button className="ft-gantt-unscheduled" onClick={onUnscheduled}>{t('noSchedule')} →</button>}
  </div></div>;
}
