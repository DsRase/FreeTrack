const lower = value => String(value).toLocaleLowerCase();
export const names = {project:'projects', type:'types', priority:'priorities', tag:'tags'};
export function parseFilters(raw, registry, lookup = {}, timezone = 'UTC') {
  const conditions = [], conditionRanges = [], errors = [], text = [];
  const tokens = [];
  for (let i = 0; i < raw.length;) {
    if (/\s/.test(raw[i])) { i++; continue; }
    const start = i; let quoted = false;
    while (i < raw.length && (quoted || !/\s/.test(raw[i]))) { if (raw[i] === '"') quoted = !quoted; i++; }
    tokens.push({ token:raw.slice(start, i), start, end:i, quoted });
  }
  for (const {token, start, end, quoted} of tokens) {
    if (quoted) { errors.push(token); continue; }
    if ((token.match(/"/g) || []).length % 2) { errors.push(token); continue; }
    const split = token.indexOf(':');
    if (split < 0) { text.push(token.replaceAll('"', '')); continue; }
    const key = lower(token.slice(0, split));
    let value = token.slice(split + 1);
    if ((key === 'is' && lower(value) === 'overdue') || (key === 'срок' && lower(value) === 'просрочено')) { conditions.push({field:'overdue', op:'eq', value:true}); conditionRanges.push({start, end}); continue; }
    const field = registry.find(item => [item.key, ...(item.aliases || []), item.labels?.ru, item.labels?.en].some(alias => alias && lower(alias) === key));
    if (!field) { errors.push(token); continue; }
    let op = field.type === 'text' && field.operators.includes('contains') ? 'contains' : field.operators[0];
    const match = value.match(/^(eq|ne|contains|empty|before|after):(.*)$/s);
    if (match) { op = match[1]; value = match[2]; }
    value = value.replace(/^"|"$/g, '');
    if (!field.operators.includes(op)) { errors.push(token); continue; }
    if (op === 'empty') value = null;
    else if (field.type === 'bool') {
      if (['true','yes','да','1'].includes(lower(value))) value = true;
      else if (['false','no','нет','0'].includes(lower(value))) value = false;
      else { errors.push(token); continue; }
    } else if (names[field.type]) {
      const matches = (lookup[names[field.type]] || []).filter(item => String(item.id) === value || lower(item.title || item.name) === lower(value));
      if (matches.length === 1) value = matches[0].id;
      else if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) { errors.push(token); continue; }
    } else if (['datetime', 'range'].includes(field.type)) {
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) {
        const target = Date.parse(value + 'Z');
        if (!Number.isFinite(target)) { errors.push(token); continue; }
        try {
          let instant = target;
          const formatter = new Intl.DateTimeFormat('en-GB', {timeZone:timezone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});
          for (let i = 0; i < 4; i++) {
            const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
            const difference = target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
            if (!difference) break;
            instant += difference;
          }
          value = new Date(instant).toISOString();
        } catch { errors.push(token); continue; }
      } else if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value))) { errors.push(token); continue; }
    }
    if (op !== 'empty' && value === '') { errors.push(token); continue; }
    conditions.push({field:field.key, op, value});
    conditionRanges.push({start, end});
  }
  return {text:text.join(' '), conditions, conditionRanges, errors};
}
export function formatCondition(condition, registry) {
  const field = registry.find(item => item.key === condition.field);
  const key = field?.aliases?.[0] || field?.key || condition.field;
  return `${key}:${condition.op}:"${String(condition.value ?? '').replaceAll('"', '')}"`;
}
