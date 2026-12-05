import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSearch, setSearchCondition, parseQuickInput, calendarRange } from './input.js';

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

test('quick input accepts English and Russian times but rejects unknown markers', () => {
  for (const phrase of ['Laundry every Mon at 09:00', 'Стирка каждый пн в 09:00']) {
    const parsed = parseQuickInput(phrase, lookup, 'UTC', new Date('2026-12-06T00:00:00Z'));
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.recurrence.local_time, '09:00');
  }
  assert.equal(parseQuickInput('Laundry foo:bar', lookup).errors[0].reason, 'unknown_key');
});

test('bounded list range uses calendar only within its limit', () => {
  assert.deepEqual(calendarRange('2026-01-01T00:00:00Z', '2026-01-01T23:59:00Z'), {from_at:'2026-01-01T00:00:00.000Z', to_at:'2026-01-02T00:00:00.000Z'});
  assert.equal(calendarRange('2026-01-01T00:00:00Z', null), null);
  assert.equal(calendarRange('2026-01-01T00:00:00Z', '2027-01-02T00:00:00Z'), null);
});

test('local date conversion handles DST gaps and chooses the first repeated time', async () => {
  const { localDateTimeToISO } = await import('./input.js');
  assert.equal(localDateTimeToISO('2026-03-29T02:30', 'Europe/Berlin'), '2026-03-29T01:30:00.000Z');
  assert.equal(localDateTimeToISO('2026-10-25T02:30', 'Europe/Berlin'), '2026-10-25T00:30:00.000Z');
  assert.equal(localDateTimeToISO('2026-01-01T00:00', 'UTC'), '2026-01-01T00:00:00.000Z');
});
