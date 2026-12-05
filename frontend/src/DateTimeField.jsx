import React, { useEffect, useRef, useState } from 'react';
const pad = n => String(n).padStart(2, '0');
const key = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
export default function DateTimeField({ name, label, initial, locale, onChange }) {
  const [value, setValue] = useState(initial || ''), [open, setOpen] = useState(false);
  const trigger = useRef(null), grid = useRef(null), pendingFocus = useRef(null);
  const today = new Date(), base = value.slice(0, 7) || `${today.getFullYear()}-${pad(today.getMonth()+1)}`;
  const [month, setMonth] = useState(base);
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  useEffect(() => { if (pendingFocus.current) { grid.current?.querySelector(`[data-day="${pendingFocus.current}"]`)?.focus(); pendingFocus.current = null; } }, [month]);
  function update(next) { setValue(next); onChange?.(next); }
  function move(delta) { const d = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)); setMonth(key(d).slice(0, 7)); }
  function navigate(e, day) {
    const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!(e.key in days) && e.key !== 'PageUp' && e.key !== 'PageDown') return;
    e.preventDefault();
    const date = new Date(`${day}T00:00:00Z`);
    if (e.key in days) date.setUTCDate(date.getUTCDate() + days[e.key]);
    else { const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + (e.key === 'PageUp' ? -1 : 1), 1)); const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate(); target.setUTCDate(Math.min(date.getUTCDate(), last)); date.setTime(target.getTime()); }
    const next = key(date), nextMonth = next.slice(0, 7);
    if (nextMonth === month) grid.current?.querySelector(`[data-day="${next}"]`)?.focus();
    else { pendingFocus.current = next; setMonth(nextMonth); }
  }
  return <div className="date-field"><label>{label}<input type="datetime-local" value={value} onChange={e => update(e.target.value)}/></label><input type="hidden" name={name} value={value}/><button ref={trigger} type="button" className="secondary" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>▦</button>{value && <button type="button" className="link" aria-label={`${label} ×`} onClick={() => update('')}>×</button>}{open && <div className="date-popup" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus(); } }}><div className="date-month"><button type="button" onClick={() => move(-1)}>‹</button><strong>{new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)}</strong><button type="button" onClick={() => move(1)}>›</button></div><div className="date-grid" ref={grid}>{Array.from({ length: 7 }, (_, i) => <span key={i}>{new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, i + 1)))}</span>)}{Array.from({ length: offset }, (_, i) => <span key={`empty${i}`}/>)}{Array.from({ length: count }, (_, i) => { const day = `${month}-${pad(i + 1)}`; return <button type="button" key={day} data-day={day} aria-pressed={value.slice(0, 10) === day} onKeyDown={e => navigate(e, day)} onClick={() => update(`${day}T${value.slice(11) || '00:00'}`)}>{i + 1}</button>; })}</div><label>{locale.startsWith('ru') ? 'Время' : 'Time'}<input type="time" value={value.slice(11) || '00:00'} onChange={e => update(`${value.slice(0, 10) || `${month}-01`}T${e.target.value}`)}/></label><button type="button" onClick={() => { setOpen(false); trigger.current?.focus(); }}>{locale.startsWith('ru') ? 'Готово' : 'Done'}</button></div>}</div>;
}
