const keys = {
  project:'project_id', проект:'project_id', type:'type_id', тип:'type_id', tag:'tag_id', тег:'tag_id',
  priority:'priority_id', приоритет:'priority_id', status:'status', статус:'status',
  is:'is', срок:'is', scheduled:'scheduled', расписание:'scheduled', period:'period', период:'period',
  date:'date', дата:'date', start:'date', начало:'date', time:'time', время:'time'
};
const lists = {project_id:'projects', type_id:'types', tag_id:'tags', priority_id:'priorities'};
const statuses = {todo:'todo', 'к выполнению':'todo', in_progress:'in_progress', 'в работе':'in_progress', done:'done', выполнено:'done', skipped:'skipped', пропущено:'skipped'};
const flags = {overdue:['overdue',true], просрочено:['overdue',true], scheduled:['scheduled',true], 'с расписанием':['scheduled',true], unscheduled:['scheduled',false], 'без расписания':['scheduled',false]};
const lower = value => value.toLocaleLowerCase();
const error = (token, reason) => ({start:token.start, end:token.end, reason});

function tokens(raw) {
  const result = [];
  let i = 0;
  while (i < raw.length) {
    if (/\s/.test(raw[i])) { i++; continue; }
    const start = i;
    let quoted = false;
    while (i < raw.length && (quoted || !/\s/.test(raw[i]))) {
      if (raw[i] === '"') quoted = !quoted;
      i++;
    }
    const source = raw.slice(start, i);
    const match = source.match(/^([^:]+):(.*)$/s);
    result.push({start, end:i, source, key:match && lower(match[1]), value:match && match[2].replace(/^"|"$/g, ''), unclosed:quoted});
  }
  return result;
}
function resolve(key, value, lookup) {
  const matches = (lookup[lists[key]] || []).filter(item => lower(String(item.name ?? item.title ?? '')) === lower(value) || String(item.id) === value);
  return matches.length === 1 ? matches[0].id : null;
}
function dateValid(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value + 'T00:00:00Z').toISOString().slice(0,10) === value;
}

export function parseSearch(raw, lookup = {}) {
  const filters = {}, errors = [], text = [];
  for (const token of tokens(raw)) {
    if (token.unclosed) { errors.push(error(token, 'unclosed_quote')); continue; }
    if (!token.key) { text.push(token.source.replace(/^"|"$/g, '')); continue; }
    const key = keys[token.key], value = token.value, v = lower(value);
    if (!key || key === 'date' || key === 'time') { errors.push(error(token, 'unknown_key')); continue; }
    if (lists[key]) {
      const id = resolve(key, value, lookup);
      if (id == null) errors.push(error(token, 'unknown_or_ambiguous_value')); else filters[key] = id;
    } else if (key === 'status') {
      if (!statuses[v]) errors.push(error(token, 'unknown_value')); else filters.status = statuses[v];
    } else if (key === 'is' || key === 'scheduled') {
      const flag = flags[v] || (key === 'scheduled' && ({true:['scheduled',true], yes:['scheduled',true], да:['scheduled',true], false:['scheduled',false], no:['scheduled',false], нет:['scheduled',false]})[v]);
      if (!flag) errors.push(error(token, 'unknown_value')); else filters[flag[0]] = flag[1];
    } else if (key === 'period') {
      const [from, to, ...extra] = value.split('..');
      if (extra.length || !dateValid(from) || !dateValid(to) || from > to) errors.push(error(token, 'invalid_period'));
      else { filters.from_at = from + 'T00:00:00'; filters.to_at = to + 'T23:59:59'; }
    }
  }
  return {text:text.join(' '), filters, errors};
}

export function setSearchCondition(raw, key, value, lookup = {}) {
  const remove = token => {
    const parsed = parseSearch(token.source, lookup);
    return Object.hasOwn(parsed.filters, key) || (key === 'period' && Object.hasOwn(parsed.filters, 'from_at')) || (keys[token.key] === key);
  };
  const remaining = tokens(raw).filter(token => !remove(token)).map(token => token.source);
  if (value !== '' && value != null && !(key === 'overdue' && value === false)) {
    const names = {project_id:'project', type_id:'type', priority_id:'priority', tag_id:'tag', overdue:'is', scheduled:'scheduled', status:'status', period:'period'};
    const formatted = key === 'overdue' ? 'overdue' : String(value);
    remaining.push(`${names[key] || key}:"${formatted.replaceAll('"', '')}"`);
  }
  return remaining.join(' ');
}

const days = {mon:1,monday:1,пн:1,понедельник:1,tue:2,tuesday:2,вт:2,вторник:2,wed:3,wednesday:3,ср:3,среда:3,thu:4,thursday:4,чт:4,четверг:4,fri:5,friday:5,пт:5,пятница:5,sat:6,saturday:6,сб:6,суббота:6,sun:7,sunday:7,вс:7,воскресенье:7};
function localParts(now, timezone) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:timezone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(now).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
}
export function parseQuickInput(raw, lookup = {}, timezone = 'UTC', now = new Date()) {
  const metadata = {}, errors = [], removed = [];
  for (const token of tokens(raw)) {
    if (token.unclosed) { errors.push(error(token, 'unclosed_quote')); continue; }
    if (!token.key || /^\d{1,2}:\d{2}$/.test(token.source)) continue;
    const key = keys[token.key];
    if (!key || (!lists[key] && key !== 'date' && key !== 'time')) { errors.push(error(token, 'unknown_key')); continue; }
    removed.push([token.start, token.end]);
    if (lists[key]) {
      const id = resolve(key, token.value, lookup);
      if (id == null) errors.push(error(token, 'unknown_or_ambiguous_value'));
      else if (key === 'tag_id') (metadata.tags ||= []).push(id);
      else metadata[key] = id;
    } else if (key === 'date') {
      if (!dateValid(token.value)) errors.push(error(token, 'invalid_date')); else metadata.date = token.value;
    } else {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(token.value)) errors.push(error(token, 'invalid_time')); else metadata.time = token.value;
    }
  }
  let content = raw.split('').map((ch, i) => removed.some(([start,end]) => i >= start && i < end) ? ' ' : ch).join('');
  let recurrence = null;
  const match = content.match(/(?:^|\s)(every|каждый|каждую)\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)(?:\s+(?:at|в)\s+(\S+))?\s*$/iu);
  if (match) {
    const weekdays = match[2].split(/\s*,\s*/).map(day => days[lower(day)]);
    const time = match[3] || metadata.time || '09:00';
    if (weekdays.some(day => !day) || new Set(weekdays).size !== weekdays.length) errors.push({start:match.index, end:raw.length, reason:'invalid_weekday'});
    else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.push({start:match.index, end:raw.length, reason:'invalid_time'});
    else {
      try {
        const local = localParts(now, timezone), today = `${local.year}-${local.month}-${local.day}`;
        let date = metadata.date && metadata.date > today ? metadata.date : today;
        let day = new Date(date + 'T00:00:00Z');
        while (!weekdays.includes(day.getUTCDay() || 7) || (date === today && time <= `${local.hour}:${local.minute}`)) {
          day.setUTCDate(day.getUTCDate() + 1); date = day.toISOString().slice(0,10);
        }
        recurrence = {start_date:date, weekdays, interval_weeks:1, local_time:time, duration_minutes:10, timezone};
      } catch { errors.push({start:match.index, end:raw.length, reason:'invalid_timezone'}); }
    }
    content = content.slice(0, match.index);
  }
  return {title:content.trim().replace(/\s+/g, ' '), recurrence, metadata, errors};
}

export function calendarRange(from, to) {
  const start = Date.parse(from), end = Date.parse(to) + 60000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 366 * 86400000) return null;
  return {from_at: new Date(start).toISOString(), to_at: new Date(end).toISOString()};
}

export function quickInputHelp(language) {
  const markers = Object.keys(keys).filter(key => ['project_id', 'type_id', 'tag_id', 'priority_id', 'date', 'time'].includes(keys[key]));
  return `${markers.join(', ')} · ${Object.keys(days).join(', ')} · ${language === 'ru' ? 'каждый' : 'every'} · YYYY-MM-DD · HH:MM`;
}

export function localDateTimeToISO(value, timezone) {
  if (!value) return null;
  const wall = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wall)) return null;
  const format = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const stamp = instant => {
    const p = Object.fromEntries(format.formatToParts(new Date(instant)).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  const offsets = new Set();
  for (let hour = -36; hour <= 36; hour += 6) { const sample = wall + hour * 3600000; offsets.add(stamp(sample) - sample); }
  const candidates = [...offsets].map(offset => { const instant = wall - offset; return { instant, difference: stamp(instant) - wall }; });
  const valid = candidates.filter(candidate => candidate.difference >= 0).sort((a, b) => a.difference - b.difference || a.instant - b.instant);
  return valid.length ? new Date(valid[0].instant).toISOString() : null;
}
