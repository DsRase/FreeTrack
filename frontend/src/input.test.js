import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSearch, setSearchCondition, parseQuickInput } from './input.js';

const lookup = { projects:[{id:'home', title:'Дом и быт'}], types:[], priorities:[], tags:[] };
test('search combines text, translated conditions and quoted lookup', () => {
  const parsed = parseSearch('бельё проект:"Дом и быт" срок:просрочено', lookup);
  assert.equal(parsed.text, 'бельё');
  assert.deepEqual(parsed.filters, {project_id:'home', overdue:true});
  assert.deepEqual(parsed.errors, []);
  assert.equal(setSearchCondition('бельё срок:просрочено', 'overdue', false, lookup), 'бельё');
});
test('invalid conditions do not become search text', () => {
  const parsed = parseSearch('hello foo:bar проект:"Дом', lookup);
  assert.equal(parsed.text, 'hello');
  assert.deepEqual(parsed.errors.map(e => e.reason), ['unknown_key', 'unclosed_quote']);
});
test('weekly input chooses next weekday in owner timezone', () => {
  const parsed = parseQuickInput('Постирать каждый пн, ср в 18:30 проект:"Дом и быт"', lookup, 'Europe/Moscow', new Date('2026-12-07T17:00:00Z'));
  assert.equal(parsed.title, 'Постирать');
  assert.equal(parsed.metadata.project_id, 'home');
  assert.deepEqual(parsed.recurrence, {start_date:'2026-12-09', weekdays:[1,3], interval_weeks:1, local_time:'18:30', duration_minutes:10, timezone:'Europe/Moscow'});
  assert.deepEqual(parsed.errors, []);
});
